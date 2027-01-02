/**
 * Đợt 8 KHTN 9 (27/12/2026) — lõi một nguồn cho bài mô hình/thẻ:
 * 16 vòng năng lượng, 31 protein (cổng riêng), 32 polymer, 33 tài
 * nguyên vỏ Trái Đất, 34 đá vôi/silicate, 35 chu trình carbon,
 * 51 phát sinh sự sống. Chỉ dùng thiết bị đã có trên bàn (ống
 * nghiệm/cốc/mô hình DNA/kính hiển vi) — không bịa thiết bị mới;
 * Bài 15/17 vẫn khóa chờ đặc tả biến thế/AC/pin mặt trời/tuabin.
 * Hiển thị, guard, chấm cùng đọc lõi này; mẫu ẩn seed chống chép.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */
import { seededRng } from './geneticsCore';

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pickN = <T,>(arr: T[], n: number, rand: () => number): T[] => shuffle(arr, rand).slice(0, n);

// --- Bài 16: vòng năng lượng / hóa thạch ---
export interface EnergySource { nameVi: string; renewable: boolean; explainVi: string }
export const ENERGY_SOURCES: EnergySource[] = [
  { nameVi: 'Than đá', renewable: false, explainVi: 'Than đá là nhiên liệu hóa thạch từ xác sinh vật chôn vùi hàng triệu năm, không tái tạo trong thang thời gian con người' },
  { nameVi: 'Dầu mỏ', renewable: false, explainVi: 'Dầu mỏ là nhiên liệu hóa thạch hình thành hàng triệu năm, khai thác nhanh hơn rất nhiều so với tốc độ hình thành' },
  { nameVi: 'Khí thiên nhiên', renewable: false, explainVi: 'Khí thiên nhiên là nhiên liệu hóa thạch, trữ lượng hữu hạn' },
  { nameVi: 'Ánh sáng Mặt Trời', renewable: true, explainVi: 'Năng lượng Mặt Trời đến Trái Đất liên tục, là nguồn tái tạo' },
  { nameVi: 'Gió', renewable: true, explainVi: 'Gió sinh ra do Mặt Trời đốt nóng không đều, là nguồn tái tạo' },
  { nameVi: 'Nước chảy (thủy điện)', renewable: true, explainVi: 'Vòng tuần hoàn nước được Mặt Trời duy trì nên thủy điện là tái tạo' },
  { nameVi: 'Sinh khối (củi, biogas)', renewable: true, explainVi: 'Sinh khối tái tạo được nếu trồng/bổ sung kịp tốc độ dùng' },
  { nameVi: 'Địa nhiệt', renewable: true, explainVi: 'Nhiệt trong lòng Trái Đất là nguồn tái tạo ở quy mô khai thác hợp lí' },
];
/** Chuỗi vòng năng lượng: Mặt Trời → quang hợp → sinh khối → hóa thạch → đốt. */
export const ENERGY_CHAIN_VI = [
  'Bức xạ Mặt Trời tới Trái Đất',
  'Quang hợp tích năng lượng vào sinh khối',
  'Xác sinh vật chôn vùi, biến đổi hàng triệu năm thành nhiên liệu hóa thạch',
  'Đốt nhiên liệu hóa thạch giải phóng nhiệt',
];

// --- Bài 31: protein (cổng riêng, lõi đúng mới mở) ---
/** Chuỗi n amino acid nối bằng n−1 liên kết peptide, thải n−1 phân tử nước (ngưng tụ). */
export function peptideBonds(aminoAcids: number): { bonds: number; waterReleased: number } {
  if (!Number.isInteger(aminoAcids) || aminoAcids < 1) throw new Error(`aminoAcids:${aminoAcids}`);
  return { bonds: aminoAcids - 1, waterReleased: aminoAcids - 1 };
}
export const PROTEIN_FACTS: { scenarioVi: string; answerVi: string; explainVi: string }[] = [
  { scenarioVi: 'Đun nóng lòng trắng trứng thấy đông đặc', answerVi: 'Biến tính protein', explainVi: 'Nhiệt phá vỡ liên kết yếu giữ cấu trúc không gian, protein biến tính và đông tụ; liên kết peptide (cấu trúc bậc 1) vẫn còn' },
  { scenarioVi: 'Thêm acid vào sữa thấy kết tủa', answerVi: 'Biến tính protein', explainVi: 'Acid làm protein sữa biến tính, mất cấu trúc không gian và kết tủa' },
  { scenarioVi: 'Enzyme trong dạ dày cắt protein thành amino acid', answerVi: 'Thủy phân liên kết peptide', explainVi: 'Thủy phân cắt liên kết peptide, protein bị phân giải thành amino acid' },
  { scenarioVi: 'Nhiều amino acid nối nhau tạo chuỗi polypeptide, thải nước', answerVi: 'Ngưng tụ tạo liên kết peptide', explainVi: 'Hai amino acid ngưng tụ tạo một liên kết peptide và thải một phân tử nước' },
];

// --- Bài 32: polymer ---
export interface PolymerPair { monomerVi: string; polymerVi: string; natural: boolean }
export const POLYMER_PAIRS: PolymerPair[] = [
  { monomerVi: 'Ethylene (CH₂=CH₂)', polymerVi: 'Polyethylene (PE)', natural: false },
  { monomerVi: 'Vinyl chloride', polymerVi: 'Poly(vinyl chloride) (PVC)', natural: false },
  { monomerVi: 'Styrene', polymerVi: 'Polystyrene (PS)', natural: false },
  { monomerVi: 'Propylene', polymerVi: 'Polypropylene (PP)', natural: false },
  { monomerVi: 'Glucose', polymerVi: 'Tinh bột / cellulose', natural: true },
  { monomerVi: 'Amino acid', polymerVi: 'Protein', natural: true },
];
/** Khối lượng gần đúng chuỗi trùng hợp cộng n mắt xích (không mất phân tử nhỏ). */
export function polymerMassApprox(monomerMass: number, units: number): number {
  return monomerMass * units;
}

// --- Bài 33: tài nguyên vỏ Trái Đất ---
export const RESOURCE_PAIRS: { resourceVi: string; productVi: string }[] = [
  { resourceVi: 'Quặng bauxite', productVi: 'Nhôm (Al)' },
  { resourceVi: 'Quặng hematite (Fe₂O₃)', productVi: 'Sắt / thép' },
  { resourceVi: 'Quặng apatite', productVi: 'Phân lân (phosphate)' },
  { resourceVi: 'Đá vôi (CaCO₃)', productVi: 'Vôi sống (CaO) / xi măng' },
  { resourceVi: 'Cát thạch anh (SiO₂)', productVi: 'Thủy tinh' },
  { resourceVi: 'Muối mỏ / nước biển', productVi: 'Muối ăn (NaCl)' },
];

// --- Bài 34: đá vôi / silicate ---
/** CaCO₃ (M=100) nung → CaO (M=56) + CO₂ (M=44); hiệu suất 100% là giả định ghi nhãn. */
export function limestoneCalcination(massCaCO3g: number): { massCaOg: number; massCO2g: number } {
  if (!Number.isFinite(massCaCO3g) || massCaCO3g < 0) {
    throw new Error(`limestoneCalcination: khối lượng CaCO3 phải ≥ 0 g, nhận ${massCaCO3g}`);
  }
  return { massCaOg: (massCaCO3g * 56) / 100, massCO2g: (massCaCO3g * 44) / 100 };
}
export const LIMESTONE_REACTIONS: { scenarioVi: string; answerVi: string; explainVi: string }[] = [
  { scenarioVi: 'Nung đá vôi CaCO₃ ở nhiệt độ cao', answerVi: 'CaO + CO₂↑', explainVi: 'CaCO₃ → CaO + CO₂ (nung vôi)' },
  { scenarioVi: 'Cho vôi sống CaO vào nước', answerVi: 'Ca(OH)₂, tỏa nhiệt', explainVi: 'CaO + H₂O → Ca(OH)₂, phản ứng tỏa nhiều nhiệt (tôi vôi)' },
  { scenarioVi: 'Dẫn CO₂ vào nước vôi trong Ca(OH)₂', answerVi: 'Kết tủa CaCO₃', explainVi: 'Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O, nước vôi vẩn đục' },
  { scenarioVi: 'Nhỏ acid HCl loãng lên đá vôi', answerVi: 'Sủi bọt khí CO₂', explainVi: 'CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O' },
];
export const SILICATE_PAIRS: { materialVi: string; productVi: string }[] = [
  { materialVi: 'Cát + đá vôi + soda, nung chảy', productVi: 'Thủy tinh' },
  { materialVi: 'Đá vôi + đất sét, nung', productVi: 'Xi măng' },
  { materialVi: 'Đất sét, tạo hình rồi nung', productVi: 'Gốm / gạch' },
];

// --- Bài 35: chu trình carbon ---
export const CARBON_FLOWS: { processVi: string; absorbs: boolean; explainVi: string }[] = [
  { processVi: 'Quang hợp của cây xanh', absorbs: true, explainVi: 'Quang hợp hấp thụ CO₂, tích carbon vào sinh khối' },
  { processVi: 'Hô hấp của sinh vật', absorbs: false, explainVi: 'Hô hấp thải CO₂ ra khí quyển' },
  { processVi: 'Đốt nhiên liệu hóa thạch', absorbs: false, explainVi: 'Đốt than/dầu/khí thải CO₂ vốn bị chôn vùi hàng triệu năm' },
  { processVi: 'Phân hủy xác sinh vật', absorbs: false, explainVi: 'Vi sinh vật phân hủy chất hữu cơ, thải CO₂' },
  { processVi: 'CO₂ hòa tan vào đại dương', absorbs: true, explainVi: 'Đại dương hấp thụ một phần CO₂ từ khí quyển' },
];
/** Đốt cháy hoàn toàn methane: CH₄ + 2O₂ → CO₂ + 2H₂O. */
export function methaneCombustion(molesCH4: number): { o2: number; co2: number; h2o: number } {
  return { o2: 2 * molesCH4, co2: molesCH4, h2o: 2 * molesCH4 };
}

// --- Bài 51: phát sinh sự sống (mô hình/giả thuyết, mốc năm gần đúng) ---
export const LIFE_TIMELINE_VI = [
  'Trái Đất hình thành (khoảng 4,6 tỉ năm trước, mốc gần đúng)',
  'Hợp chất hữu cơ đơn giản hình thành từ chất vô cơ',
  'Đại phân tử (protein, nucleic acid) xuất hiện',
  'Tế bào sơ khai chưa có nhân hoàn chỉnh xuất hiện',
  'Sinh vật quang hợp thải oxygen, khí quyển giàu O₂ dần',
  'Tế bào nhân thực và sinh vật đa bào phát triển',
];


// --- KHTN 8 đợt 2 (27/12/2026): Hóa 2/5/6/7/8/10/11/12 + Sinh 41–47 ---
// Thẻ kéo thả trên thiết bị đã có (ống nghiệm/kính hiển vi), lõi một
// nguồn cho hiển thị/chấm; hóa chất chỉ mô phỏng, số sinh thái là
// mô hình ghi nhãn, không trình bày như số đo thật. KNTT CHƯA KIỂM CHỨNG.
export interface ClassifyFact { scenarioVi: string; answerVi: string; explainVi: string }
export const KHTN8_REACTION_SIGNS: ClassifyFact[] = [
  { scenarioVi: 'Cho đinh sắt vào dung dịch CuSO₄, đinh phủ lớp đồng đỏ, dung dịch nhạt màu', answerVi: 'Phản ứng hóa học', explainVi: 'Sắt đẩy đồng khỏi muối: Fe + CuSO₄ → FeSO₄ + Cu, có chất mới tạo thành' },
  { scenarioVi: 'Trộn dung dịch BaCl₂ với Na₂SO₄ xuất hiện kết tủa trắng BaSO₄', answerVi: 'Phản ứng hóa học', explainVi: 'Kết tủa chất mới BaSO₄ là dấu hiệu phản ứng trao đổi' },
  { scenarioVi: 'Đốt cháy than trong oxygen tỏa nhiệt, tạo khí CO₂', answerVi: 'Phản ứng hóa học', explainVi: 'C + O₂ → CO₂, tỏa nhiệt và tạo chất mới' },
  { scenarioVi: 'Hòa tan đường vào nước thành dung dịch trong suốt', answerVi: 'Không phải phản ứng hóa học', explainVi: 'Hòa tan là biến đổi vật lí, đường vẫn là đường, cô cạn thu lại được' },
  { scenarioVi: 'Đá lạnh tan thành nước lỏng khi để ngoài trời', answerVi: 'Không phải phản ứng hóa học', explainVi: 'Nóng chảy là biến đổi trạng thái vật lí, vẫn là H₂O' },
  { scenarioVi: 'Bẻ nhỏ viên phấn thành bột phấn', answerVi: 'Không phải phản ứng hóa học', explainVi: 'Chỉ thay đổi hình dạng/kích thước, không tạo chất mới' },
];
export const KHTN8_RATE_FACTORS: ClassifyFact[] = [
  { scenarioVi: 'Tăng nhiệt độ của hỗn hợp phản ứng', answerVi: 'Tăng tốc độ phản ứng', explainVi: 'Hạt chuyển động nhanh hơn, va chạm hiệu quả nhiều hơn' },
  { scenarioVi: 'Tăng nồng độ chất phản ứng trong dung dịch', answerVi: 'Tăng tốc độ phản ứng', explainVi: 'Nhiều hạt trong cùng thể tích nên va chạm thường xuyên hơn' },
  { scenarioVi: 'Nghiền nhỏ chất rắn trước khi phản ứng', answerVi: 'Tăng tốc độ phản ứng', explainVi: 'Diện tích tiếp xúc bề mặt lớn hơn' },
  { scenarioVi: 'Thêm chất xúc tác phù hợp', answerVi: 'Tăng tốc độ phản ứng', explainVi: 'Xúc tác làm phản ứng nhanh hơn và không bị tiêu hao sau phản ứng' },
  { scenarioVi: 'Pha loãng dung dịch phản ứng bằng nhiều nước', answerVi: 'Giảm tốc độ phản ứng', explainVi: 'Nồng độ giảm nên va chạm ít thường xuyên hơn' },
  { scenarioVi: 'Để thực phẩm trong tủ lạnh', answerVi: 'Giảm tốc độ phản ứng', explainVi: 'Nhiệt độ thấp làm chậm phản ứng phân hủy thực phẩm' },
];
export const KHTN8_ACID_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Acid HCl loãng + kẽm Zn', answerVi: 'Sủi bọt khí H₂', explainVi: 'Zn + 2HCl → ZnCl₂ + H₂↑ (mô phỏng, không tự làm thật)' },
  { scenarioVi: 'Acid HCl + đá vôi CaCO₃', answerVi: 'Sủi bọt khí CO₂', explainVi: 'CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O' },
  { scenarioVi: 'Nhỏ acid lên giấy quỳ tím', answerVi: 'Quỳ tím hóa đỏ', explainVi: 'Dung dịch acid làm quỳ tím chuyển đỏ, pH < 7' },
  { scenarioVi: 'Acid HCl + base NaOH', answerVi: 'Tạo muối và nước', explainVi: 'HCl + NaOH → NaCl + H₂O, phản ứng trung hòa' },
  { scenarioVi: 'Acid HCl loãng + đồng Cu', answerVi: 'Không phản ứng', explainVi: 'Cu đứng sau H trong dãy hoạt động nên không đẩy được H₂ khỏi acid loãng' },
];
export const KHTN8_OXIDE_FACTS: ClassifyFact[] = [
  { scenarioVi: 'CaO (vôi sống)', answerVi: 'Oxide base', explainVi: 'Oxide của kim loại Ca, tác dụng với nước tạo base Ca(OH)₂' },
  { scenarioVi: 'CO₂ (carbon dioxide)', answerVi: 'Oxide acid', explainVi: 'Oxide của phi kim C, tác dụng với nước tạo acid carbonic yếu' },
  { scenarioVi: 'CuO (đồng(II) oxide)', answerVi: 'Oxide base', explainVi: 'Oxide kim loại, tác dụng với acid tạo muối và nước' },
  { scenarioVi: 'SO₂ (sulfur dioxide)', answerVi: 'Oxide acid', explainVi: 'Oxide phi kim S, là một nguyên nhân gây mưa acid' },
  { scenarioVi: 'Fe₂O₃ (sắt(III) oxide)', answerVi: 'Oxide base', explainVi: 'Oxide của kim loại Fe' },
  { scenarioVi: 'P₂O₅ (diphosphorus pentoxide)', answerVi: 'Oxide acid', explainVi: 'Oxide phi kim P, tác dụng với nước tạo acid phosphoric' },
];
export const KHTN8_SALT_FACTS: ClassifyFact[] = [
  { scenarioVi: 'NaCl (muối ăn) cho vào nước, khuấy', answerVi: 'Tan trong nước', explainVi: 'NaCl tan tốt, tạo dung dịch muối' },
  { scenarioVi: 'CaCO₃ (đá vôi) cho vào nước', answerVi: 'Không tan trong nước', explainVi: 'CaCO₃ hầu như không tan trong nước ở điều kiện thường' },
  { scenarioVi: 'Trộn BaCl₂ với Na₂SO₄', answerVi: 'Tạo kết tủa BaSO₄', explainVi: 'BaCl₂ + Na₂SO₄ → BaSO₄↓ + 2NaCl' },
  { scenarioVi: 'Đun nóng dung dịch muối ăn đến khi nước bay hơi hết', answerVi: 'Thu được muối kết tinh', explainVi: 'Cô cạn là cách tách muối tan khỏi dung dịch' },
  { scenarioVi: 'AgNO₃ + NaCl', answerVi: 'Tạo kết tủa AgCl', explainVi: 'AgNO₃ + NaCl → AgCl↓ + NaNO₃, kết tủa trắng' },
];
export const KHTN8_FERTILIZER_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Nguyên tố N trong phân đạm giúp cây', answerVi: 'Phát triển thân lá, xanh tốt', explainVi: 'Nitrogen là thành phần của protein/chlorophyll, thúc đẩy sinh trưởng thân lá' },
  { scenarioVi: 'Nguyên tố P trong phân lân giúp cây', answerVi: 'Phát triển rễ, hoa, quả', explainVi: 'Phosphorus hỗ trợ rễ và quá trình ra hoa kết quả' },
  { scenarioVi: 'Nguyên tố K trong phân kali giúp cây', answerVi: 'Tăng sức chống chịu, cứng cây', explainVi: 'Potassium giúp cây chịu hạn/lạnh/sâu bệnh tốt hơn' },
  { scenarioVi: 'Bón quá nhiều phân đạm cho cây', answerVi: 'Cây tốt lá nhưng yếu, dễ đổ/sâu bệnh', explainVi: 'Thừa đạm làm thân lá mềm yếu, lãng phí và gây ô nhiễm nước' },
  { scenarioVi: 'Nhãn phân NPK 16-16-8 cho biết', answerVi: 'Tỉ lệ % N – P₂O₅ – K₂O theo khối lượng', explainVi: 'Ba số trên nhãn là hàm lượng dinh dưỡng quy đổi theo thứ tự N, P₂O₅, K₂O' },
];
export const KHTN8_ECO_FACTORS: ClassifyFact[] = [
  { scenarioVi: 'Ánh sáng Mặt Trời chiếu vào vườn cây', answerVi: 'Nhân tố vô sinh', explainVi: 'Ánh sáng là nhân tố không sống của môi trường' },
  { scenarioVi: 'Nhiệt độ không khí thay đổi theo mùa', answerVi: 'Nhân tố vô sinh', explainVi: 'Nhiệt độ là nhân tố vật lí của môi trường' },
  { scenarioVi: 'Ong thụ phấn cho hoa trong vườn', answerVi: 'Nhân tố hữu sinh', explainVi: 'Ong là sinh vật sống tác động lên cây' },
  { scenarioVi: 'Cỏ dại cạnh tranh nước với cây trồng', answerVi: 'Nhân tố hữu sinh', explainVi: 'Cạnh tranh giữa các sinh vật là quan hệ hữu sinh' },
  { scenarioVi: 'Độ ẩm đất sau cơn mưa', answerVi: 'Nhân tố vô sinh', explainVi: 'Nước/độ ẩm là nhân tố không sống' },
  { scenarioVi: 'Vi khuẩn phân hủy lá rụng trong đất', answerVi: 'Nhân tố hữu sinh', explainVi: 'Vi khuẩn là sinh vật sống trong môi trường' },
];
export const KHTN8_POPULATION_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Tất cả cá rô phi trong một ao nuôi', answerVi: 'Quần thể sinh vật', explainVi: 'Cùng loài, cùng sống trong một không gian và thời điểm xác định' },
  { scenarioVi: 'Tất cả cây lúa, cỏ dại, châu chấu trong ruộng', answerVi: 'Quần xã sinh vật', explainVi: 'Nhiều loài khác nhau cùng sống trong một khu vực' },
  { scenarioVi: 'Một đàn voi trong rừng', answerVi: 'Quần thể sinh vật', explainVi: 'Các cá thể cùng loài voi sống cùng nhau' },
  { scenarioVi: 'Mật độ quần thể cho biết', answerVi: 'Số cá thể trên một đơn vị diện tích/thể tích', explainVi: 'Mật độ = số cá thể ÷ diện tích (hoặc thể tích) nơi sống' },
  { scenarioVi: 'Tỉ lệ giới tính của quần thể ảnh hưởng tới', answerVi: 'Khả năng sinh sản của quần thể', explainVi: 'Tỉ lệ đực/cái phù hợp giúp quần thể duy trì số lượng' },
];
export const KHTN8_COMMUNITY_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Loài có số lượng nhiều, vai trò lớn trong quần xã', answerVi: 'Loài ưu thế', explainVi: 'Loài ưu thế quyết định nhiều đặc điểm của quần xã' },
  { scenarioVi: 'Quần xã có nhiều loài khác nhau', answerVi: 'Độ đa dạng cao', explainVi: 'Số loài càng nhiều, độ đa dạng của quần xã càng cao' },
  { scenarioVi: 'Cây xanh trong quần xã ao hồ là', answerVi: 'Sinh vật sản xuất', explainVi: 'Quang hợp tạo chất hữu cơ từ chất vô cơ' },
  { scenarioVi: 'Cá ăn rong, cá lớn ăn cá nhỏ trong ao', answerVi: 'Quan hệ dinh dưỡng', explainVi: 'Các loài liên hệ qua chuỗi/lưới thức ăn' },
  { scenarioVi: 'Loài chỉ có ở một quần xã, không có ở nơi khác', answerVi: 'Loài đặc trưng', explainVi: 'Loài đặc trưng là dấu hiệu nhận biết quần xã đó' },
];
export const KHTN8_ECOSYSTEM_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Cỏ → châu chấu → ếch → rắn', answerVi: 'Chuỗi thức ăn', explainVi: 'Mỗi mắt xích là một bậc dinh dưỡng, mũi tên chỉ chiều truyền năng lượng' },
  { scenarioVi: 'Vi khuẩn/nấm phân hủy xác sinh vật', answerVi: 'Sinh vật phân giải', explainVi: 'Trả chất vô cơ về môi trường cho sinh vật sản xuất dùng lại' },
  { scenarioVi: 'Năng lượng truyền qua các bậc dinh dưỡng', answerVi: 'Giảm dần qua mỗi bậc', explainVi: 'Phần lớn năng lượng mất qua hô hấp, bài tiết, nhiệt; chỉ một phần tích lũy' },
  { scenarioVi: 'Hệ sinh thái gồm', answerVi: 'Quần xã sinh vật + môi trường sống', explainVi: 'Sinh vật và các nhân tố vô sinh tác động qua lại tạo hệ thống hoàn chỉnh' },
  { scenarioVi: 'Nhiều chuỗi thức ăn đan xen nhau', answerVi: 'Lưới thức ăn', explainVi: 'Một loài có thể ăn nhiều loài và bị nhiều loài ăn' },
];
export const KHTN8_BIOSPHERE_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Sinh quyển là', answerVi: 'Nơi có sự sống trên Trái Đất', explainVi: 'Gồm phần thấp khí quyển, thủy quyển và phần trên thạch quyển có sinh vật' },
  { scenarioVi: 'Sinh vật sống trong nước thuộc', answerVi: 'Thủy quyển', explainVi: 'Môi trường nước của sinh quyển' },
  { scenarioVi: 'Sinh vật sống trên mặt đất thuộc', answerVi: 'Thạch quyển (phần trên)', explainVi: 'Lớp đất đá bề mặt nơi sinh vật sinh sống' },
  { scenarioVi: 'Chim bay, côn trùng bay sống trong', answerVi: 'Khí quyển (phần thấp)', explainVi: 'Lớp không khí gần mặt đất có sự sống' },
  { scenarioVi: 'Đa dạng sinh học cao nhất thường ở', answerVi: 'Rừng mưa nhiệt đới', explainVi: 'Khí hậu nóng ẩm quanh năm, nhiều loài sinh sống' },
];
export const KHTN8_BALANCE_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Số thỏ tăng nhiều, cáo (ăn thỏ) sau đó tăng theo', answerVi: 'Cân bằng tự nhiên tự điều chỉnh', explainVi: 'Vật ăn thịt tăng làm số con mồi giảm trở lại, dao động quanh mức cân bằng' },
  { scenarioVi: 'Phá rừng đầu nguồn làm lũ quét, sạt lở tăng', answerVi: 'Mất cân bằng tự nhiên', explainVi: 'Mất thảm thực vật giữ nước/đất làm hệ sinh thái suy thoái' },
  { scenarioVi: 'Thả cá ngoại lai ăn thịt cá bản địa vào hồ', answerVi: 'Nguy cơ mất cân bằng', explainVi: 'Loài ngoại lai xâm hại có thể làm giảm/loại trừ loài bản địa' },
  { scenarioVi: 'Trồng rừng, bảo vệ nguồn nước', answerVi: 'Góp phần giữ cân bằng tự nhiên', explainVi: 'Phục hồi nơi sống và chu trình nước của hệ sinh thái' },
  { scenarioVi: 'Săn bắt quá mức một loài trong thời gian dài', answerVi: 'Quần thể suy giảm, có thể tuyệt chủng', explainVi: 'Khai thác vượt khả năng sinh sản làm số lượng giảm dần' },
];
export const KHTN8_PROTECT_FACTS: ClassifyFact[] = [
  { scenarioVi: 'Phân loại rác, tái chế chai nhựa', answerVi: 'Bảo vệ môi trường', explainVi: 'Giảm rác thải và tiết kiệm tài nguyên' },
  { scenarioVi: 'Xả nước thải chưa xử lí ra sông', answerVi: 'Gây ô nhiễm môi trường', explainVi: 'Chất thải làm suy giảm chất lượng nước, hại sinh vật thủy sinh' },
  { scenarioVi: 'Trồng cây xanh quanh trường học', answerVi: 'Bảo vệ môi trường', explainVi: 'Cây hấp thụ CO₂, lọc bụi, tạo bóng mát và nơi sống' },
  { scenarioVi: 'Đốt rác nhựa ngoài trời', answerVi: 'Gây ô nhiễm môi trường', explainVi: 'Khói đốt nhựa chứa chất độc hại cho không khí và sức khỏe' },
  { scenarioVi: 'Tiết kiệm điện, tắt đèn khi không dùng', answerVi: 'Bảo vệ môi trường', explainVi: 'Giảm phát thải từ sản xuất điện' },
];
export const KHTN8_D3_3: ClassifyFact[] = [
  { scenarioVi: '1 mol khí ở 25 °C, 1 bar có thể tích khoảng', answerVi: '24,79 L', explainVi: 'Thể tích mol khí ở điều kiện phòng thí nghiệm 25 °C, 1 bar là khoảng 24,79 L/mol' },
  { scenarioVi: 'Khí CO₂ (M = 44) so với không khí (M ≈ 29)', answerVi: 'Nặng hơn không khí', explainVi: 'Tỉ khối d = 44/29 ≈ 1,52 > 1 nên CO₂ nặng hơn không khí' },
  { scenarioVi: 'Khí H₂ (M = 2) so với không khí', answerVi: 'Nhẹ hơn không khí rất nhiều', explainVi: 'd = 2/29 ≈ 0,07 nên H₂ nhẹ hơn không khí, bay lên' },
  { scenarioVi: 'Số mol trong 49,58 L khí ở 25 °C, 1 bar', answerVi: '2 mol', explainVi: 'n = V/24,79 = 49,58/24,79 = 2 mol' },
  { scenarioVi: 'Khối lượng của 0,5 mol O₂ (M = 32 g/mol)', answerVi: '16 g', explainVi: 'm = nM = 0,5 × 32 = 16 g' },
];
export const KHTN8_D3_15: ClassifyFact[] = [
  { scenarioVi: 'Cùng một lực, diện tích tiếp xúc càng nhỏ thì áp suất', answerVi: 'Càng lớn', explainVi: 'p = F/S, S nhỏ thì p lớn, như mũi đinh nhọn dễ xuyên' },
  { scenarioVi: 'Lực 100 N tác dụng lên diện tích 0,5 m² gây áp suất', answerVi: '200 Pa', explainVi: 'p = 100/0,5 = 200 Pa' },
  { scenarioVi: 'Đi giày đế rộng trên cát lún ít hơn giày gót nhọn vì', answerVi: 'Diện tích tiếp xúc lớn, áp suất nhỏ', explainVi: 'Cùng trọng lượng, đế rộng làm S lớn nên p nhỏ' },
  { scenarioVi: 'Đơn vị áp suất trong hệ SI là', answerVi: 'Pascal (Pa)', explainVi: '1 Pa = 1 N/m²' },
  { scenarioVi: 'Tăng gấp đôi lực ép, giữ nguyên diện tích thì áp suất', answerVi: 'Tăng gấp đôi', explainVi: 'p tỉ lệ thuận với F khi S không đổi' },
];
export const KHTN8_D3_16: ClassifyFact[] = [
  { scenarioVi: 'Càng xuống sâu trong nước, áp suất chất lỏng', answerVi: 'Càng lớn', explainVi: 'p = ρgh tăng theo độ sâu h' },
  { scenarioVi: 'Áp suất do cột nước cao 1 m gây ra (ρ = 1000 kg/m³) khoảng', answerVi: '9 807 Pa', explainVi: 'p = 1000 × 9,80665 × 1 ≈ 9 807 Pa' },
  { scenarioVi: 'Áp suất khí quyển ở mực nước biển khoảng', answerVi: '101 325 Pa', explainVi: 'Khoảng 1 atm = 101 325 Pa, giảm khi lên cao' },
  { scenarioVi: 'Hai điểm cùng độ sâu trong cùng chất lỏng đứng yên có áp suất', answerVi: 'Bằng nhau', explainVi: 'p chỉ phụ thuộc ρ, g, h nên cùng h thì bằng nhau' },
  { scenarioVi: 'Thợ lặn xuống sâu phải mặc đồ chịu áp vì', answerVi: 'Áp suất nước tăng theo độ sâu', explainVi: 'Độ sâu lớn làm p = ρgh lớn, ép lên cơ thể' },
];
export const KHTN8_D3_23: ClassifyFact[] = [
  { scenarioVi: 'Dây tóc bóng đèn nóng đỏ và phát sáng', answerVi: 'Tác dụng nhiệt và phát sáng', explainVi: 'Dòng điện làm dây tóc nóng tới mức phát sáng' },
  { scenarioVi: 'Nam châm điện hút đinh sắt khi có dòng điện', answerVi: 'Tác dụng từ', explainVi: 'Cuộn dây có dòng điện tạo từ trường như nam châm' },
  { scenarioVi: 'Điện phân dung dịch muối tạo chất mới ở điện cực (mô phỏng)', answerVi: 'Tác dụng hóa học', explainVi: 'Dòng điện gây phản ứng hóa học ở điện cực' },
  { scenarioVi: 'Bàn là, bếp điện làm nóng vật', answerVi: 'Tác dụng nhiệt', explainVi: 'Điện năng chuyển thành nhiệt năng ở dây đốt' },
  { scenarioVi: 'Đèn LED phát sáng khi có dòng điện qua', answerVi: 'Tác dụng phát sáng', explainVi: 'Điện năng chuyển một phần thành quang năng' },
];
export const KHTN8_D3_28: ClassifyFact[] = [
  { scenarioVi: 'Đầu thìa kim loại cắm trong nước nóng cũng nóng lên', answerVi: 'Dẫn nhiệt', explainVi: 'Nhiệt truyền qua vật rắn từ phần nóng sang phần lạnh' },
  { scenarioVi: 'Nước trong ấm đun sôi, dòng nước nóng đi lên, lạnh đi xuống', answerVi: 'Đối lưu', explainVi: 'Chất lỏng chuyển động thành dòng mang nhiệt theo' },
  { scenarioVi: 'Đứng gần bếp lửa thấy ấm dù không chạm vào', answerVi: 'Bức xạ nhiệt', explainVi: 'Nhiệt truyền bằng tia nhiệt, không cần môi trường vật chất' },
  { scenarioVi: 'Mặc áo sáng màu mùa hè đỡ nóng hơn áo đen', answerVi: 'Hấp thụ bức xạ ít hơn', explainVi: 'Màu sáng phản xạ bức xạ nhiệt tốt hơn màu tối' },
  { scenarioVi: 'Phích nước có lớp chân không giữa hai thành thủy tinh giúp ngăn', answerVi: 'Dẫn nhiệt và đối lưu', explainVi: 'Chân không không có vật chất để dẫn nhiệt hay đối lưu, chỉ còn bức xạ' },
];
export const KHTN8_D3_29: ClassifyFact[] = [
  { scenarioVi: 'Hầu hết chất rắn khi nóng lên thì', answerVi: 'Nở ra, thể tích tăng', explainVi: 'Các hạt dao động mạnh hơn, khoảng cách trung bình tăng' },
  { scenarioVi: 'Cùng tăng nhiệt độ, chất khí nở', answerVi: 'Nhiều hơn chất lỏng và chất rắn', explainVi: 'Khí nở vì nhiệt mạnh nhất, rắn nở ít nhất' },
  { scenarioVi: 'Băng kép gồm hai kim loại nở khác nhau khi nóng sẽ', answerVi: 'Cong về phía kim loại nở ít hơn', explainVi: 'Hai lớp giãn nở không đều làm băng kép cong' },
  { scenarioVi: 'Khe hở giữa các thanh ray đường sắt để', answerVi: 'Ray giãn nở khi trời nóng không bị cong', explainVi: 'Chừa chỗ cho ray dài ra khi nhiệt độ tăng' },
  { scenarioVi: 'Nước ở khoảng 4 °C có đặc điểm', answerVi: 'Khối lượng riêng lớn nhất', explainVi: 'Nước co lại khi lạnh tới 4 °C rồi nở ra khi lạnh tiếp, khác thường' },
];
export const KHTN8_D3_30: ClassifyFact[] = [
  { scenarioVi: 'Đơn vị cấu tạo và chức năng cơ bản của cơ thể', answerVi: 'Tế bào', explainVi: 'Cơ thể người gồm nhiều tế bào chuyên hóa' },
  { scenarioVi: 'Tập hợp tế bào giống nhau cùng thực hiện một chức năng', answerVi: 'Mô', explainVi: 'Ví dụ mô cơ, mô thần kinh, mô biểu bì' },
  { scenarioVi: 'Tim, phổi, dạ dày thuộc cấp tổ chức', answerVi: 'Cơ quan', explainVi: 'Cơ quan gồm nhiều mô phối hợp một chức năng' },
  { scenarioVi: 'Hệ tuần hoàn, hệ hô hấp thuộc cấp tổ chức', answerVi: 'Hệ cơ quan', explainVi: 'Nhiều cơ quan phối hợp thực hiện chức năng lớn' },
  { scenarioVi: 'Cơ thể người được điều hòa thống nhất nhờ', answerVi: 'Hệ thần kinh và hệ nội tiết', explainVi: 'Hai hệ này phối hợp điều hòa hoạt động các cơ quan' },
];
export const KHTN8_D3_31: ClassifyFact[] = [
  { scenarioVi: 'Bộ xương người trưởng thành có khoảng', answerVi: '206 xương', explainVi: 'Số xương thay đổi theo tuổi, người lớn khoảng 206' },
  { scenarioVi: 'Nơi nối giữa hai đầu xương gọi là', answerVi: 'Khớp', explainVi: 'Khớp giúp cơ thể cử động linh hoạt' },
  { scenarioVi: 'Cơ co rút kéo xương qua', answerVi: 'Gân', explainVi: 'Gân nối cơ với xương, truyền lực co cơ' },
  { scenarioVi: 'Xương chắc khỏe nhờ chất khoáng chủ yếu', answerVi: 'Canxi và phosphate', explainVi: 'Muối khoáng làm xương cứng, chất hữu cơ làm xương dẻo' },
  { scenarioVi: 'Tập thể dục đều đặn giúp hệ vận động', answerVi: 'Cơ khỏe, xương chắc, khớp linh hoạt', explainVi: 'Vận động hợp lí tăng sức cơ và mật độ xương' },
];
export const KHTN8_D3_32: ClassifyFact[] = [
  { scenarioVi: 'Tiêu hóa hóa học tinh bột bắt đầu ở', answerVi: 'Miệng', explainVi: 'Amylase trong nước bọt phân giải một phần tinh bột' },
  { scenarioVi: 'Acid HCl và enzyme pepsin hoạt động ở', answerVi: 'Dạ dày', explainVi: 'Dạ dày tiêu hóa một phần protein' },
  { scenarioVi: 'Hấp thụ chất dinh dưỡng chủ yếu diễn ra ở', answerVi: 'Ruột non', explainVi: 'Lông ruột tăng diện tích hấp thụ rất lớn' },
  { scenarioVi: 'Gan tiết dịch mật giúp', answerVi: 'Nhũ tương hóa chất béo', explainVi: 'Mật chia nhỏ giọt béo để enzyme tiêu hóa dễ hơn' },
  { scenarioVi: 'Ăn đủ chất, đúng bữa giúp', answerVi: 'Cơ thể đủ năng lượng và chất xây dựng', explainVi: 'Dinh dưỡng cân đối phòng thiếu/thừa chất' },
];
export const KHTN8_D3_33: ClassifyFact[] = [
  { scenarioVi: 'Thành phần máu vận chuyển oxygen chủ yếu', answerVi: 'Hồng cầu', explainVi: 'Hemoglobin trong hồng cầu gắn và chở oxygen' },
  { scenarioVi: 'Bạch cầu có vai trò chính', answerVi: 'Bảo vệ cơ thể chống vi sinh vật gây bệnh', explainVi: 'Bạch cầu thực bào và tạo kháng thể' },
  { scenarioVi: 'Tiểu cầu tham gia', answerVi: 'Đông máu, cầm máu', explainVi: 'Tiểu cầu giúp tạo cục máu đông bịt vết thương' },
  { scenarioVi: 'Mạch đưa máu từ tim đi khắp cơ thể', answerVi: 'Động mạch', explainVi: 'Động mạch thành dày, chịu áp lực cao' },
  { scenarioVi: 'Vòng tuần hoàn nhỏ đưa máu tới', answerVi: 'Phổi', explainVi: 'Máu trao đổi khí ở phổi rồi về tim' },
];
export const KHTN8_D3_34: ClassifyFact[] = [
  { scenarioVi: 'Trao đổi khí giữa cơ thể và môi trường diễn ra ở', answerVi: 'Phế nang của phổi', explainVi: 'Thành phế nang mỏng, nhiều mao mạch' },
  { scenarioVi: 'Cơ hoành co xuống khi', answerVi: 'Hít vào', explainVi: 'Lồng ngực mở rộng, không khí tràn vào phổi' },
  { scenarioVi: 'Khí thở ra chứa nhiều hơn khí hít vào', answerVi: 'Carbon dioxide', explainVi: 'Tế bào hô hấp thải CO₂ vào máu rồi ra phổi' },
  { scenarioVi: 'Hút thuốc lá gây hại hệ hô hấp vì', answerVi: 'Chất độc phá hủy phế nang, tăng nguy cơ ung thư phổi', explainVi: 'Khói thuốc chứa nhiều chất gây ung thư' },
  { scenarioVi: 'Tập hít thở sâu, thể dục giúp', answerVi: 'Phổi thông khí tốt, dung tích sống tăng', explainVi: 'Vận động tăng nhu cầu oxygen và sức cơ hô hấp' },
];
export const KHTN8_D3_35: ClassifyFact[] = [
  { scenarioVi: 'Cơ quan lọc máu tạo nước tiểu', answerVi: 'Thận', explainVi: 'Đơn vị lọc của thận là nephron' },
  { scenarioVi: 'Chất thải chứa nitrogen chủ yếu trong nước tiểu', answerVi: 'Urê', explainVi: 'Gan chuyển ammonia độc thành urê ít độc hơn' },
  { scenarioVi: 'Nước tiểu từ thận xuống bàng quang qua', answerVi: 'Ống dẫn nước tiểu', explainVi: 'Bàng quang chứa nước tiểu trước khi thải ra' },
  { scenarioVi: 'Uống đủ nước giúp hệ bài tiết', answerVi: 'Lọc và thải chất cặn hiệu quả, giảm sỏi thận', explainVi: 'Nước pha loãng chất thải trong nước tiểu' },
  { scenarioVi: 'Da bài tiết một phần chất thải qua', answerVi: 'Mồ hôi', explainVi: 'Mồ hôi chứa nước, muối và một ít urê' },
];
export const KHTN8_D3_36: ClassifyFact[] = [
  { scenarioVi: 'Môi trường trong cơ thể gồm chủ yếu', answerVi: 'Máu, bạch huyết và dịch mô', explainVi: 'Các tế bào sống trong dịch mô' },
  { scenarioVi: 'Thân nhiệt người bình thường khoảng', answerVi: '37 °C', explainVi: 'Cơ thể điều hòa giữ thân nhiệt ổn định quanh 37 °C' },
  { scenarioVi: 'Khi đường huyết tăng sau bữa ăn, hormone hạ đường huyết là', answerVi: 'Insulin', explainVi: 'Insulin do tuyến tụy tiết, giúp tế bào lấy glucose' },
  { scenarioVi: 'Cân bằng nội môi là', answerVi: 'Giữ các chỉ số bên trong ổn định trong giới hạn', explainVi: 'Ví dụ pH máu, đường huyết, thân nhiệt ổn định' },
  { scenarioVi: 'Thận góp phần cân bằng nội môi bằng cách', answerVi: 'Điều hòa nước và muối trong máu', explainVi: 'Thận tăng/giảm thải nước, muối theo nhu cầu' },
];
export const KHTN8_D3_37: ClassifyFact[] = [
  { scenarioVi: 'Đơn vị cấu tạo của hệ thần kinh', answerVi: 'Nơron (tế bào thần kinh)', explainVi: 'Nơron dẫn truyền xung thần kinh' },
  { scenarioVi: 'Rút tay khỏi vật nóng là ví dụ', answerVi: 'Phản xạ', explainVi: 'Phản xạ nhanh, không cần ý thức điều khiển' },
  { scenarioVi: 'Bộ phận của mắt điều tiết để nhìn rõ vật gần/xa', answerVi: 'Thể thủy tinh', explainVi: 'Thể thủy tinh thay đổi độ cong khi điều tiết' },
  { scenarioVi: 'Âm thanh được thu nhận và chuyển thành xung thần kinh ở', answerVi: 'Ốc tai', explainVi: 'Tế bào thụ cảm thính giác trong ốc tai' },
  { scenarioVi: 'Bảo vệ mắt khi học tập cần', answerVi: 'Ánh sáng đủ, khoảng cách hợp lí, nghỉ mắt', explainVi: 'Giảm mỏi mắt và nguy cơ cận thị' },
];
export const KHTN8_D3_38: ClassifyFact[] = [
  { scenarioVi: 'Tuyến nội tiết tiết hormone trực tiếp vào', answerVi: 'Máu', explainVi: 'Hormone theo máu tới cơ quan đích' },
  { scenarioVi: 'Hormone tăng trưởng GH do tuyến nào tiết', answerVi: 'Tuyến yên', explainVi: 'GH kích thích cơ thể lớn lên' },
  { scenarioVi: 'Insulin do tuyến nào tiết', answerVi: 'Tuyến tụy', explainVi: 'Insulin hạ đường huyết' },
  { scenarioVi: 'Thiếu iodine lâu ngày ảnh hưởng tuyến', answerVi: 'Tuyến giáp', explainVi: 'Thiếu iodine gây bướu cổ, chậm phát triển' },
  { scenarioVi: 'Hormone tác động với lượng', answerVi: 'Rất nhỏ nhưng hiệu quả lớn', explainVi: 'Nồng độ hormone trong máu rất thấp' },
];
export const KHTN8_D3_39: ClassifyFact[] = [
  { scenarioVi: 'Lớp ngoài cùng của da có vai trò', answerVi: 'Bảo vệ, ngăn vi sinh vật xâm nhập', explainVi: 'Biểu bì là hàng rào bảo vệ cơ thể' },
  { scenarioVi: 'Khi trời nóng, cơ thể hạ nhiệt chủ yếu bằng', answerVi: 'Ra mồ hôi, mồ hôi bay hơi', explainVi: 'Bay hơi nước lấy nhiệt khỏi da' },
  { scenarioVi: 'Khi trời lạnh, mạch máu dưới da', answerVi: 'Co lại', explainVi: 'Giảm mất nhiệt qua da' },
  { scenarioVi: 'Sắc tố melanin trong da giúp', answerVi: 'Chống tác hại của tia tử ngoại', explainVi: 'Melanin hấp thụ tia UV' },
  { scenarioVi: 'Giữ da sạch, tránh nắng gắt giúp', answerVi: 'Phòng bệnh da và cháy nắng', explainVi: 'Vệ sinh da giảm nhiễm khuẩn' },
];
export const KHTN8_D3_40: ClassifyFact[] = [
  { scenarioVi: 'Tế bào sinh dục đực là', answerVi: 'Tinh trùng', explainVi: 'Tinh trùng được tạo ở tinh hoàn' },
  { scenarioVi: 'Tế bào sinh dục cái là', answerVi: 'Trứng', explainVi: 'Trứng được tạo ở buồng trứng' },
  { scenarioVi: 'Thụ tinh là sự kết hợp của', answerVi: 'Tinh trùng với trứng tạo hợp tử', explainVi: 'Hợp tử phát triển thành phôi' },
  { scenarioVi: 'Thai nhi phát triển trong cơ thể mẹ ở', answerVi: 'Tử cung', explainVi: 'Thai nhận dinh dưỡng qua nhau thai' },
  { scenarioVi: 'Tuổi dậy thì cơ thể thay đổi do', answerVi: 'Hormone sinh dục tăng', explainVi: 'Xuất hiện đặc điểm sinh dục thứ cấp' },
];

/** p = F/S (Pa). */
export function surfacePressurePa(forceN:number, areaM2:number){ if(!(forceN>=0)) throw new Error('force'); if(!(areaM2>0)) throw new Error('area'); return forceN/areaM2; }
/** p = rho*g*h, g mot nguon 9.80665. */
export function liquidPressurePa(rho:number,h:number){ if(!(rho>0)) throw new Error('rho'); if(!(h>=0)) throw new Error('h'); return rho*9.80665*h; }
/** n = V/24.79 L o 25C 1 bar (gia dinh ghi ro). */
export function gasMolesRoom(volumeL:number){ if(!(volumeL>=0)) throw new Error('volume'); return volumeL/24.79; }
/** Bảo toàn khối lượng: m sản phẩm còn lại = m chất phản ứng − m đã biết. */
export function massConservationMissing(reactantsG: number, knownProductsG: number): number {
  return reactantsG - knownProductsG;
}
/** Tính theo phương trình: mol sản phẩm = mol chất đầu × tỉ lệ hệ số. */
export function stoichiometricMoles(molesIn: number, coeffIn: number, coeffOut: number): number {
  return (molesIn * coeffOut) / coeffIn;
}
/** Mật độ quần thể (mô hình): cá thể trên đơn vị diện tích. */
export function populationDensity(individuals: number, area: number): number {
  return individuals / area;
}


// --- KHTN 7 đợt 2 (27/12/2026): 38 bài thẻ khái niệm WF-94..131 ---
// Neo thiết bị tương ứng từng bài trên bàn, chưa qua cổng 5 trục nên
// ghi chạy thẻ — neo CHƯA ĐẠT; số/mô hình ghi nhãn, KNTT CHƯA KIỂM CHỨNG.
/** Tốc độ từ đồ thị s–t: v = Δs/Δt. */
export function graphSpeedMs(deltaSM: number, deltaTS: number): number {
  if (!(deltaSM >= 0) || !(deltaTS > 0)) throw new Error('graphSpeed');
  return deltaSM / deltaTS;
}
/** Quãng phanh mô hình s = v²/(2a), a là giả định ghi rõ khi dùng. */
export function brakingDistanceM(speedMs: number, decelMs2: number): number {
  if (!(speedMs >= 0) || !(decelMs2 > 0)) throw new Error('braking');
  return (speedMs * speedMs) / (2 * decelMs2);
}
/** Tần số âm f = 1/T (Hz). */
export function soundFrequencyHz(periodS: number): number {
  if (!(periodS > 0)) throw new Error('frequency');
  return 1 / periodS;
}

// --- KHTN 6 đợt 1 (27/12/2026): 51 bài thẻ khái niệm WF-132..182 ---
// Neo thiết bị tương ứng từng bài, chưa qua cổng 5 trục: chạy thẻ — neo CHƯA ĐẠT.
/** Trọng lượng P = m·g, g một nguồn 9,80665 m/s². */
export function weightN(massKg: number): number {
  if (!(massKg >= 0)) throw new Error('weight');
  return massKg * 9.80665;
}
/** Đổi độ dài m → cm. */
export function metresToCm(m: number): number {
  if (!(m >= 0)) throw new Error('length');
  return m * 100;
}
export const KHTN6_CONCEPT_FACTS: Record<string, { facts: ClassifyFact[]; promptVi: string }> = {
  'khtn6-bai01-gioi-thieu-ve-khoa-hoc-tu-nhien': { promptVi: 'Dụng cụ đo cơ bản đã bố trí sẵn trên bàn. Ghép đáp án đúng về khoa học tự nhiên.', facts: [
    { scenarioVi: 'Khoa học tự nhiên nghiên cứu', answerVi: 'Các hiện tượng, sự vật trong tự nhiên', explainVi: 'Gồm vật lí, hoá học, sinh học, khoa học Trái Đất' },
    { scenarioVi: 'Bước đầu của phương pháp tìm hiểu tự nhiên thường là', answerVi: 'Quan sát và đặt câu hỏi', explainVi: 'Từ quan sát nảy sinh vấn đề cần giải đáp' },
    { scenarioVi: 'Kết luận khoa học cần dựa trên', answerVi: 'Bằng chứng từ quan sát, thí nghiệm', explainVi: 'Không kết luận chỉ theo cảm tính' },
    { scenarioVi: 'Đo chiều dài dùng dụng cụ', answerVi: 'Thước', explainVi: 'Thước đo độ dài, đơn vị mét' },
    { scenarioVi: 'Ví dụ hiện tượng tự nhiên', answerVi: 'Mưa rơi, cây lớn lên', explainVi: 'Đều là hiện tượng trong tự nhiên' },
  ] },
  'khtn6-bai04-su-dung-kinh-hien-vi-quang-hoc': { promptVi: 'Kính hiển vi/kính lúp bố trí sẵn, bật đèn quan sát mẫu. Kính hiển vi chưa qua cổng 5 trục, ghi chạy thẻ — neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Bộ phận phóng đại ảnh gần mẫu vật', answerVi: 'Vật kính', explainVi: 'Vật kính tạo ảnh phóng đại của mẫu' },
    { scenarioVi: 'Bộ phận mắt nhìn vào', answerVi: 'Thị kính', explainVi: 'Thị kính phóng đại thêm ảnh' },
    { scenarioVi: 'Khi bắt đầu quan sát nên dùng vật kính', answerVi: 'Độ phóng đại nhỏ nhất', explainVi: 'Dễ tìm mẫu, tránh chạm mẫu' },
    { scenarioVi: 'Núm chỉnh thô dùng để', answerVi: 'Đưa mẫu vào vùng nhìn rõ ban đầu', explainVi: 'Sau đó chỉnh tinh cho nét' },
    { scenarioVi: 'Độ phóng đại của kính bằng', answerVi: 'Độ phóng đại vật kính × thị kính', explainVi: 'Ví dụ 10x × 10x = 100x' },
  ] },
  'khtn6-bai05-do-chieu-dai': { promptVi: 'Thước/vật mẫu bố trí sẵn. Ghép đáp án đúng về đo chiều dài.', facts: [
    { scenarioVi: 'Đơn vị đo chiều dài trong SI', answerVi: 'Mét (m)', explainVi: '1 m = 100 cm = 1000 mm' },
    { scenarioVi: 'Giới hạn đo của thước là', answerVi: 'Chiều dài lớn nhất thước đo được', explainVi: 'Ghi trên thước' },
    { scenarioVi: 'Độ chia nhỏ nhất là', answerVi: 'Khoảng cách giữa hai vạch chia liên tiếp', explainVi: 'Quyết định độ chính xác đọc số' },
    { scenarioVi: 'Khi đo cần đặt thước', answerVi: 'Dọc theo chiều dài vật, vạch 0 ngang đầu vật', explainVi: 'Mắt nhìn vuông góc với vạch chia' },
    { scenarioVi: 'Đổi 2,5 m ra cm', answerVi: '250 cm', explainVi: '2,5 × 100 = 250 cm' },
  ] },
  'khtn6-bai07-do-thoi-gian': { promptVi: 'Đồng hồ bấm giây/máng bố trí sẵn. Ghép đáp án đúng về đo thời gian.', facts: [
    { scenarioVi: 'Đơn vị đo thời gian trong SI', answerVi: 'Giây (s)', explainVi: '1 phút = 60 s, 1 giờ = 3600 s' },
    { scenarioVi: 'Dụng cụ đo thời gian của một sự kiện ngắn', answerVi: 'Đồng hồ bấm giây', explainVi: 'Bấm bắt đầu/kết thúc sự kiện' },
    { scenarioVi: 'Đổi 2 phút 30 giây ra giây', answerVi: '150 s', explainVi: '2 × 60 + 30 = 150 s' },
    { scenarioVi: 'Sai số khi bấm đồng hồ thường do', answerVi: 'Phản ứng của người bấm', explainVi: 'Bấm chậm/nhanh so với sự kiện' },
    { scenarioVi: 'Đo nhiều lần rồi lấy trung bình giúp', answerVi: 'Giảm sai số ngẫu nhiên', explainVi: 'Kết quả đáng tin cậy hơn' },
  ] },
  'khtn6-bai08-do-nhiet-do': { promptVi: 'Nhiệt kế/cốc/đèn cồn mô phỏng bố trí sẵn, châm đèn đun cốc quan sát nhiệt kế tăng. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Đơn vị đo nhiệt độ thường dùng ở Việt Nam', answerVi: 'Độ Celsius (°C)', explainVi: 'Nước đóng băng 0 °C, sôi 100 °C ở áp suất thường' },
    { scenarioVi: 'Nhiệt độ nước đá đang tan khoảng', answerVi: '0 °C', explainVi: 'Mốc của thang Celsius' },
    { scenarioVi: 'Nhiệt độ cơ thể người bình thường khoảng', answerVi: '37 °C', explainVi: 'Khoảng 36,5–37,5 °C' },
    { scenarioVi: 'Khi đo nhiệt độ chất lỏng, bầu nhiệt kế cần', answerVi: 'Ngập trong chất lỏng, không chạm đáy cốc', explainVi: 'Chạm đáy làm sai số đo' },
    { scenarioVi: 'Nhiệt kế y tế dùng đo', answerVi: 'Thân nhiệt', explainVi: 'Khoảng đo hẹp quanh 35–42 °C' },
  ] },
  'khtn6-bai09-su-da-dang-cua-chat': { promptVi: 'Mẫu chất bố trí sẵn, cân mẫu trên đĩa cân. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Vật thể là', answerVi: 'Những gì tồn tại quanh ta, có hình dạng xác định', explainVi: 'Ví dụ cái bàn, viên đá' },
    { scenarioVi: 'Chất là', answerVi: 'Vật liệu tạo nên vật thể', explainVi: 'Bàn gỗ làm từ chất cellulose...' },
    { scenarioVi: 'Nước là một', answerVi: 'Chất', explainVi: 'Nước có tính chất xác định' },
    { scenarioVi: 'Tính chất vật lí của chất gồm', answerVi: 'Màu, mùi, trạng thái, nhiệt độ nóng chảy', explainVi: 'Quan sát/đo được không tạo chất mới' },
    { scenarioVi: 'Mỗi chất có', answerVi: 'Tính chất nhất định để nhận biết', explainVi: 'Ví dụ muối tan trong nước, cát không tan' },
  ] },
  'khtn6-bai10-cac-the-cua-chat-va-su-chuyen-the': { promptVi: 'Cốc/đèn cồn mô phỏng/nhiệt kế bố trí sẵn, đun cốc quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Chất ở thể rắn có', answerVi: 'Hình dạng và thể tích xác định', explainVi: 'Các hạt sắp xếp chặt' },
    { scenarioVi: 'Chất ở thể khí có', answerVi: 'Không hình dạng, không thể tích xác định', explainVi: 'Khí lan ra khắp bình chứa' },
    { scenarioVi: 'Nước đá tan thành nước là sự', answerVi: 'Nóng chảy', explainVi: 'Rắn chuyển thành lỏng' },
    { scenarioVi: 'Nước bay hơi thành hơi nước là sự', answerVi: 'Hoá hơi (bay hơi)', explainVi: 'Lỏng chuyển thành khí' },
    { scenarioVi: 'Hơi nước ngưng tụ thành giọt nước là sự', answerVi: 'Ngưng tụ', explainVi: 'Khí chuyển thành lỏng' },
  ] },
  'khtn6-bai11-oxygen-khong-khi': { promptVi: 'Bình/đèn bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng về oxygen và không khí.', facts: [
    { scenarioVi: 'Khí chiếm khoảng 21% thể tích không khí', answerVi: 'Oxygen (O₂)', explainVi: 'Nitrogen chiếm khoảng 78%' },
    { scenarioVi: 'Khí cần cho sự cháy và hô hấp', answerVi: 'Oxygen', explainVi: 'Cháy cần oxygen duy trì' },
    { scenarioVi: 'Thành phần chính của không khí', answerVi: 'Nitrogen và oxygen', explainVi: 'Cộng hơi nước, CO₂, khí hiếm lượng nhỏ' },
    { scenarioVi: 'Carbon dioxide trong không khí tăng gây', answerVi: 'Hiệu ứng nhà kính mạnh hơn', explainVi: 'Góp phần biến đổi khí hậu' },
    { scenarioVi: 'Để bảo vệ không khí trong lành cần', answerVi: 'Trồng cây, giảm khí thải', explainVi: 'Cây hấp thụ CO₂, thải O₂' },
  ] },
  'khtn6-bai12-mot-so-vat-lieu': { promptVi: 'Mẫu vật liệu/kính lúp bố trí sẵn. Ghép vật liệu với tính chất/công dụng đúng.', facts: [
    { scenarioVi: 'Kim loại dẫn điện tốt dùng làm', answerVi: 'Dây điện', explainVi: 'Đồng, nhôm dẫn điện tốt' },
    { scenarioVi: 'Thuỷ tinh có tính chất', answerVi: 'Trong suốt, dễ vỡ', explainVi: 'Dùng làm cửa kính, chai lọ' },
    { scenarioVi: 'Nhựa có ưu điểm', answerVi: 'Nhẹ, không gỉ, dễ tạo hình', explainVi: 'Nhưng khó phân huỷ gây ô nhiễm' },
    { scenarioVi: 'Gỗ dùng làm đồ nội thất vì', answerVi: 'Cứng vừa, dễ gia công', explainVi: 'Cần bảo vệ rừng khi khai thác' },
    { scenarioVi: 'Cao su có tính chất', answerVi: 'Đàn hồi tốt', explainVi: 'Dùng làm lốp xe, dây chun' },
  ] },
  'khtn6-bai13-mot-so-nguyen-lieu': { promptVi: 'Mẫu chất/cân bố trí sẵn, cân mẫu. Ghép nguyên liệu với sản phẩm đúng.', facts: [
    { scenarioVi: 'Quặng sắt là nguyên liệu sản xuất', answerVi: 'Sắt, thép', explainVi: 'Luyện quặng thu kim loại sắt' },
    { scenarioVi: 'Đá vôi là nguyên liệu sản xuất', answerVi: 'Vôi, xi măng', explainVi: 'Nung đá vôi được vôi sống' },
    { scenarioVi: 'Cát là nguyên liệu sản xuất', answerVi: 'Thuỷ tinh', explainVi: 'Nung chảy cát với phụ gia' },
    { scenarioVi: 'Dầu mỏ là nguyên liệu sản xuất', answerVi: 'Xăng, nhựa', explainVi: 'Chưng cất dầu mỏ' },
    { scenarioVi: 'Nguyên liệu là', answerVi: 'Chất lấy từ tự nhiên để sản xuất sản phẩm', explainVi: 'Ví dụ quặng, gỗ, dầu mỏ' },
  ] },
  'khtn6-bai14-mot-so-nhien-lieu': { promptVi: 'Đèn cồn mô phỏng bố trí sẵn, châm đèn quan sát toả nhiệt. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nhiên liệu là chất', answerVi: 'Khi cháy toả nhiệt và phát sáng', explainVi: 'Ví dụ xăng, than, củi' },
    { scenarioVi: 'Nhiên liệu hoá thạch gồm', answerVi: 'Than đá, dầu mỏ, khí thiên nhiên', explainVi: 'Hình thành hàng triệu năm' },
    { scenarioVi: 'Đốt nhiên liệu hoá thạch thải', answerVi: 'Khí CO₂', explainVi: 'Góp phần hiệu ứng nhà kính' },
    { scenarioVi: 'Biogas là nhiên liệu', answerVi: 'Tái tạo từ chất thải hữu cơ', explainVi: 'Lên men phân, rác hữu cơ' },
    { scenarioVi: 'Dùng nhiên liệu an toàn cần', answerVi: 'Tránh xa nguồn lửa khi chưa dùng, thông gió', explainVi: 'Phòng cháy, ngộ độc khí' },
  ] },
  'khtn6-bai15-mot-so-luong-thuc-thuc-pham': { promptVi: 'Mẫu chất/cân/kính lúp bố trí sẵn, cân mẫu. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Lương thực chính ở Việt Nam', answerVi: 'Gạo (lúa)', explainVi: 'Cung cấp tinh bột, năng lượng' },
    { scenarioVi: 'Chất cung cấp năng lượng chính trong gạo', answerVi: 'Tinh bột', explainVi: 'Carbohydrate dự trữ ở cây' },
    { scenarioVi: 'Thịt, cá, trứng giàu', answerVi: 'Protein (chất đạm)', explainVi: 'Cần cho xây dựng cơ thể' },
    { scenarioVi: 'Rau, quả cung cấp nhiều', answerVi: 'Vitamin và chất xơ', explainVi: 'Tốt cho tiêu hoá, sức khoẻ' },
    { scenarioVi: 'Bảo quản thực phẩm cần', answerVi: 'Khô ráo, sạch, nhiệt độ phù hợp', explainVi: 'Tránh nấm mốc, vi khuẩn' },
  ] },
  'khtn6-bai16-hon-hop-cac-chat': { promptVi: 'Cốc/mẫu chất/máy khuấy bố trí sẵn, vặn khuấy trộn hỗn hợp. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Hỗn hợp gồm', answerVi: 'Hai hay nhiều chất trộn lẫn', explainVi: 'Ví dụ nước muối, không khí' },
    { scenarioVi: 'Chất tinh khiết là chất', answerVi: 'Chỉ gồm một chất, tính chất xác định', explainVi: 'Ví dụ nước cất' },
    { scenarioVi: 'Nước muối là', answerVi: 'Hỗn hợp (dung dịch)', explainVi: 'Muối tan đều trong nước' },
    { scenarioVi: 'Huyền phù là hỗn hợp', answerVi: 'Chất rắn không tan lơ lửng trong lỏng', explainVi: 'Ví dụ nước phù sa' },
    { scenarioVi: 'Nhũ tương là hỗn hợp', answerVi: 'Các giọt lỏng không tan vào nhau', explainVi: 'Ví dụ dầu ăn trộn nước' },
  ] },
  'khtn6-bai17-tach-chat-khoi-hon-hop': { promptVi: 'Cốc/bình/đèn cồn mô phỏng bố trí sẵn, đun cốc. Ghép phương pháp tách đúng.', facts: [
    { scenarioVi: 'Tách cát không tan khỏi nước dùng', answerVi: 'Lọc', explainVi: 'Giấy lọc giữ cát, nước chảy qua' },
    { scenarioVi: 'Thu muối từ nước muối dùng', answerVi: 'Cô cạn', explainVi: 'Nước bay hơi, muối kết tinh lại' },
    { scenarioVi: 'Tách dầu ăn nổi trên nước dùng', answerVi: 'Chiết (gạn)', explainVi: 'Hai lớp lỏng không trộn lẫn' },
    { scenarioVi: 'Nguyên tắc lọc dựa vào', answerVi: 'Kích thước hạt chất rắn không tan', explainVi: 'Hạt lớn bị giữ trên giấy lọc' },
    { scenarioVi: 'Cô cạn dựa vào sự', answerVi: 'Bay hơi của chất lỏng', explainVi: 'Chất rắn tan ở lại' },
  ] },
  'khtn6-bai18-te-bao-don-vi-co-ban-cua-su-song': { promptVi: 'Kính hiển vi/kính lúp bố trí sẵn, bật đèn quan sát mẫu. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Đơn vị cấu tạo cơ bản của cơ thể sống', answerVi: 'Tế bào', explainVi: 'Mọi cơ thể sống gồm tế bào' },
    { scenarioVi: 'Tế bào chỉ quan sát rõ bằng', answerVi: 'Kính hiển vi', explainVi: 'Tế bào rất nhỏ, mắt thường không thấy rõ' },
    { scenarioVi: 'Sinh vật đơn bào gồm', answerVi: 'Một tế bào', explainVi: 'Ví dụ trùng roi, vi khuẩn' },
    { scenarioVi: 'Sinh vật đa bào gồm', answerVi: 'Nhiều tế bào', explainVi: 'Ví dụ cây, con người' },
    { scenarioVi: 'Tế bào thực hiện', answerVi: 'Các hoạt động sống cơ bản', explainVi: 'Trao đổi chất, lớn lên, sinh sản' },
  ] },
  'khtn6-bai19-cau-tao-va-chuc-nang-cac-thanh-phan-cua-te-bao': { promptVi: 'Kính hiển vi bố trí sẵn, bật đèn quan sát. Ghép thành phần tế bào với chức năng đúng.', facts: [
    { scenarioVi: 'Màng tế bào có chức năng', answerVi: 'Bao bọc, kiểm soát chất ra vào tế bào', explainVi: 'Ranh giới của tế bào' },
    { scenarioVi: 'Nhân tế bào chứa', answerVi: 'Vật chất di truyền, điều khiển hoạt động tế bào', explainVi: 'Trung tâm điều khiển' },
    { scenarioVi: 'Tế bào chất là nơi', answerVi: 'Diễn ra nhiều hoạt động sống', explainVi: 'Chứa các bào quan' },
    { scenarioVi: 'Lục lạp ở tế bào thực vật giúp', answerVi: 'Quang hợp', explainVi: 'Chứa diệp lục hấp thụ ánh sáng' },
    { scenarioVi: 'Thành tế bào thực vật giúp', answerVi: 'Giữ hình dạng, bảo vệ tế bào', explainVi: 'Tế bào động vật không có thành này' },
  ] },
  'khtn6-bai20-su-lon-len-va-sinh-san-cua-te-bao': { promptVi: 'Kính hiển vi bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Tế bào lớn lên nhờ', answerVi: 'Trao đổi chất, tích luỹ chất', explainVi: 'Tăng kích thước, khối lượng' },
    { scenarioVi: 'Sinh sản của tế bào là', answerVi: 'Một tế bào phân chia thành hai tế bào con', explainVi: 'Giúp cơ thể lớn lên, thay tế bào hỏng' },
    { scenarioVi: 'Cơ thể lớn lên chủ yếu do', answerVi: 'Số lượng và kích thước tế bào tăng', explainVi: 'Phân chia tế bào tạo tế bào mới' },
    { scenarioVi: 'Tế bào con nhận từ tế bào mẹ', answerVi: 'Vật chất di truyền giống mẹ', explainVi: 'Đảm bảo tính ổn định' },
    { scenarioVi: 'Vết thương lành lại nhờ', answerVi: 'Tế bào phân chia tạo tế bào mới', explainVi: 'Thay thế tế bào bị tổn thương' },
  ] },
  'khtn6-bai21-thuc-hanh-quan-sat-va-phan-biet-mot-so-loai-te-bao': { promptVi: 'Kính hiển vi/kính lúp bố trí sẵn, bật đèn quan sát mẫu. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Khi quan sát tế bào bằng kính hiển vi cần', answerVi: 'Làm tiêu bản mỏng, trong', explainVi: 'Ánh sáng xuyên qua mẫu' },
    { scenarioVi: 'Tế bào thực vật thường có', answerVi: 'Thành tế bào, lục lạp', explainVi: 'Hình dạng khá đều' },
    { scenarioVi: 'Tế bào động vật không có', answerVi: 'Thành tế bào và lục lạp', explainVi: 'Hình dạng đa dạng' },
    { scenarioVi: 'Bắt đầu quan sát ở vật kính', answerVi: 'Độ phóng đại nhỏ', explainVi: 'Tìm vùng mẫu trước khi phóng đại lớn' },
    { scenarioVi: 'Ghi chép quan sát cần', answerVi: 'Vẽ hình, ghi chú thích', explainVi: 'Đối chiếu hình thật quan sát được' },
  ] },
  'khtn6-bai22-co-the-sinh-vat': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Cơ thể đơn bào gồm', answerVi: 'Một tế bào thực hiện mọi hoạt động sống', explainVi: 'Ví dụ trùng biến hình' },
    { scenarioVi: 'Cơ thể đa bào gồm', answerVi: 'Nhiều tế bào chuyên hoá', explainVi: 'Ví dụ cây xanh, con mèo' },
    { scenarioVi: 'Cây xanh là cơ thể', answerVi: 'Đa bào', explainVi: 'Gồm rễ, thân, lá nhiều tế bào' },
    { scenarioVi: 'Vi khuẩn là cơ thể', answerVi: 'Đơn bào', explainVi: 'Chỉ một tế bào' },
    { scenarioVi: 'Mọi cơ thể sống đều', answerVi: 'Trao đổi chất, lớn lên, sinh sản', explainVi: 'Dấu hiệu của sự sống' },
  ] },
  'khtn6-bai23-to-chuc-co-the-da-bao': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát. Ghép cấp tổ chức đúng.', facts: [
    { scenarioVi: 'Tập hợp tế bào giống nhau cùng chức năng tạo', answerVi: 'Mô', explainVi: 'Ví dụ mô cơ, mô biểu bì' },
    { scenarioVi: 'Nhiều mô tạo thành', answerVi: 'Cơ quan', explainVi: 'Ví dụ lá cây, tim' },
    { scenarioVi: 'Nhiều cơ quan phối hợp tạo', answerVi: 'Hệ cơ quan', explainVi: 'Ví dụ hệ tiêu hoá' },
    { scenarioVi: 'Thứ tự tổ chức từ nhỏ đến lớn', answerVi: 'Tế bào → mô → cơ quan → hệ cơ quan → cơ thể', explainVi: 'Cấp sau gồm cấp trước' },
    { scenarioVi: 'Rễ, thân, lá của cây là', answerVi: 'Cơ quan', explainVi: 'Mỗi cơ quan có chức năng riêng' },
  ] },
  'khtn6-bai24-thuc-hanh-quan-sat-va-mo-ta-co-the-don-bao-co-the-da-bao': { promptVi: 'Kính hiển vi/cành lá bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Cơ thể đơn bào quan sát bằng', answerVi: 'Kính hiển vi', explainVi: 'Kích thước rất nhỏ' },
    { scenarioVi: 'Cơ thể đa bào như cây quan sát bằng', answerVi: 'Mắt thường, kính lúp', explainVi: 'Thấy rõ rễ thân lá' },
    { scenarioVi: 'Trùng roi là cơ thể', answerVi: 'Đơn bào', explainVi: 'Di chuyển bằng roi' },
    { scenarioVi: 'Mô tả sinh vật cần ghi', answerVi: 'Hình dạng, kích thước, màu sắc, nơi sống', explainVi: 'Đặc điểm quan sát được' },
    { scenarioVi: 'Phân biệt đơn bào/đa bào dựa vào', answerVi: 'Số lượng tế bào cấu tạo', explainVi: 'Một hay nhiều tế bào' },
  ] },
  'khtn6-bai25-he-thong-phan-loai-sinh-vat': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát mẫu. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Phân loại sinh vật dựa vào', answerVi: 'Đặc điểm giống và khác nhau', explainVi: 'Nhóm sinh vật có quan hệ họ hàng' },
    { scenarioVi: 'Đơn vị phân loại nhỏ nhất thường dùng', answerVi: 'Loài', explainVi: 'Cá thể cùng loài sinh sản được với nhau' },
    { scenarioVi: 'Các cấp phân loại từ lớn đến nhỏ', answerVi: 'Giới → ngành → lớp → bộ → họ → chi → loài', explainVi: 'Càng xuống càng giống nhau' },
    { scenarioVi: 'Tên khoa học của loài gồm', answerVi: 'Tên chi và tên loài', explainVi: 'Ví dụ Homo sapiens' },
    { scenarioVi: 'Phân loại giúp', answerVi: 'Nhận biết, nghiên cứu sinh vật dễ dàng', explainVi: 'Thấy quan hệ tiến hoá' },
  ] },
  'khtn6-bai26-khoa-luong-phan': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát đặc điểm mẫu. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Khóa lưỡng phân dùng để', answerVi: 'Xác định tên sinh vật', explainVi: 'Qua các cặp đặc điểm đối lập' },
    { scenarioVi: 'Mỗi bước của khóa gồm', answerVi: 'Hai lựa chọn trái ngược nhau', explainVi: 'Chọn một, đi tiếp bước sau' },
    { scenarioVi: 'Đặc điểm dùng trong khóa phải', answerVi: 'Quan sát được rõ ràng', explainVi: 'Ví dụ có cánh/không cánh' },
    { scenarioVi: 'Khóa lưỡng phân kết thúc khi', answerVi: 'Xác định được loài/nhóm sinh vật', explainVi: 'Không còn lựa chọn phân chia' },
    { scenarioVi: 'Ví dụ cặp đối lập', answerVi: 'Có hoa / không có hoa', explainVi: 'Đặc điểm dễ quan sát ở thực vật' },
  ] },
  'khtn6-bai27-vi-khuan': { promptVi: 'Kính hiển vi/ống nghiệm bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng về vi khuẩn.', facts: [
    { scenarioVi: 'Vi khuẩn là sinh vật', answerVi: 'Đơn bào, kích thước rất nhỏ', explainVi: 'Chỉ thấy rõ qua kính hiển vi' },
    { scenarioVi: 'Tế bào vi khuẩn chưa có', answerVi: 'Nhân hoàn chỉnh', explainVi: 'Vật chất di truyền nằm trong tế bào chất' },
    { scenarioVi: 'Vi khuẩn có lợi giúp', answerVi: 'Làm sữa chua, phân huỷ chất hữu cơ', explainVi: 'Lên men lactic' },
    { scenarioVi: 'Một số vi khuẩn gây', answerVi: 'Bệnh cho người, vật nuôi', explainVi: 'Ví dụ lao, tả' },
    { scenarioVi: 'Vi khuẩn sinh sản chủ yếu bằng', answerVi: 'Phân đôi tế bào', explainVi: 'Một tế bào thành hai tế bào con' },
  ] },
  'khtn6-bai28-thuc-hanh-lam-sua-chua-va-quan-sat-vi-khuan': { promptVi: 'Cốc/nhiệt kế/kính hiển vi bố trí sẵn. Mô hình học tập, không ăn mẫu thí nghiệm. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Sữa chua hình thành nhờ', answerVi: 'Vi khuẩn lactic lên men đường sữa', explainVi: 'Tạo acid lactic làm sữa đông' },
    { scenarioVi: 'Vị chua của sữa chua do', answerVi: 'Acid lactic', explainVi: 'pH giảm khi lên men' },
    { scenarioVi: 'Ủ sữa chua cần nhiệt độ', answerVi: 'Ấm vừa, khoảng 40 °C', explainVi: 'Vi khuẩn hoạt động tốt' },
    { scenarioVi: 'Dụng cụ làm sữa chua cần', answerVi: 'Sạch, tiệt trùng', explainVi: 'Tránh vi khuẩn lạ làm hỏng' },
    { scenarioVi: 'Quan sát vi khuẩn sữa chua bằng', answerVi: 'Kính hiển vi', explainVi: 'Tế bào hình que/cầu rất nhỏ' },
  ] },
  // P0 27/12: virus KHÔNG nhìn thấy bằng kính hiển vi quang học trường
  // học — bài chỉ dùng mô hình/hình minh họa có nhãn, không quan sát thật.
  'khtn6-bai29-virus': { promptVi: 'Chỉ học qua mô hình/hình minh họa virus có nhãn rõ (không phải virus thật). Virus KHÔNG nhìn thấy bằng kính hiển vi quang học trường học; muốn thấy hình dạng virus cần kính hiển vi điện tử. Không quan sát virus thật trong bài này. Ghép đáp án đúng về virus.', facts: [
    { scenarioVi: 'Virus chưa được coi là cơ thể sống hoàn chỉnh vì', answerVi: 'Chưa có cấu tạo tế bào', explainVi: 'Không tự trao đổi chất, sinh sản' },
    { scenarioVi: 'Virus chỉ nhân lên khi', answerVi: 'Kí sinh trong tế bào sống', explainVi: 'Dùng bộ máy tế bào chủ' },
    { scenarioVi: 'Virus gây bệnh ví dụ', answerVi: 'Cúm, sởi, COVID-19', explainVi: 'Bệnh do virus gây ra' },
    { scenarioVi: 'Để nhìn thấy hình dạng virus cần', answerVi: 'Kính hiển vi điện tử', explainVi: 'Virus quá nhỏ, kính hiển vi quang học trường học không thấy được; ở lớp chỉ xem mô hình/hình minh họa có nhãn' },
    { scenarioVi: 'Phòng bệnh do virus cần', answerVi: 'Vệ sinh tay, tiêm vắc xin', explainVi: 'Vắc xin giúp tạo miễn dịch; vệ sinh tay giảm lây nhiễm' },
  ] },
  'khtn6-bai30-nguyen-sinh-vat': { promptVi: 'Kính hiển vi/bình nước bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nguyên sinh vật phần lớn là', answerVi: 'Cơ thể đơn bào có nhân hoàn chỉnh', explainVi: 'Ví dụ trùng roi, trùng giày' },
    { scenarioVi: 'Trùng giày di chuyển bằng', answerVi: 'Lông bơi', explainVi: 'Nhiều lông nhỏ quanh cơ thể' },
    { scenarioVi: 'Trùng roi có thể', answerVi: 'Quang hợp nhờ lục lạp', explainVi: 'Vừa tự dưỡng vừa dị dưỡng' },
    { scenarioVi: 'Một số nguyên sinh vật gây bệnh', answerVi: 'Kí sinh trùng sốt rét', explainVi: 'Truyền qua muỗi' },
    { scenarioVi: 'Nguyên sinh vật sống chủ yếu ở', answerVi: 'Môi trường nước, nơi ẩm ướt', explainVi: 'Ao hồ, đất ẩm' },
  ] },
  'khtn6-bai31-thuc-hanh-quan-sat-nguyen-sinh-vat': { promptVi: 'Kính hiển vi/bình mẫu bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Mẫu nguyên sinh vật thường lấy từ', answerVi: 'Nước ao, hồ có váng xanh', explainVi: 'Nơi nhiều vi sinh vật' },
    { scenarioVi: 'Quan sát nguyên sinh vật bằng', answerVi: 'Kính hiển vi', explainVi: 'Kích thước hiển vi' },
    { scenarioVi: 'Khi làm tiêu bản cần', answerVi: 'Lấy giọt nước nhỏ, đậy lá kính', explainVi: 'Tránh bọt khí che mẫu' },
    { scenarioVi: 'Trùng giày có hình dạng', answerVi: 'Giống chiếc giày', explainVi: 'Đặc điểm nhận biết' },
    { scenarioVi: 'Ghi chép cần vẽ', answerVi: 'Hình dạng và cách di chuyển', explainVi: 'Quan sát trực tiếp qua kính' },
  ] },
  'khtn6-bai32-nam': { promptVi: 'Kính lúp/cành lá bố trí sẵn, bật đèn quan sát mẫu nấm mô hình. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nấm không có', answerVi: 'Diệp lục, không quang hợp', explainVi: 'Dinh dưỡng dị dưỡng' },
    { scenarioVi: 'Cơ thể nấm mốc gồm', answerVi: 'Các sợi nấm', explainVi: 'Lan trên bề mặt thức ăn' },
    { scenarioVi: 'Nấm sinh sản bằng', answerVi: 'Bào tử', explainVi: 'Bào tử phát tán trong không khí' },
    { scenarioVi: 'Nấm men dùng để', answerVi: 'Làm bánh mì, rượu', explainVi: 'Lên men sinh khí CO₂' },
    { scenarioVi: 'Một số nấm gây hại', answerVi: 'Làm hỏng thực phẩm, gây bệnh da', explainVi: 'Mốc trên bánh mì' },
  ] },
  'khtn6-bai33-thuc-hanh-quan-sat-cac-loai-nam': { promptVi: 'Kính lúp/kính hiển vi bố trí sẵn, bật đèn quan sát. Không ăn nấm lạ. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Cấu tạo nấm mũ gồm', answerVi: 'Mũ nấm, phiến nấm, cuống nấm', explainVi: 'Bào tử nằm ở phiến nấm' },
    { scenarioVi: 'Nấm mốc quan sát rõ bằng', answerVi: 'Kính lúp, kính hiển vi', explainVi: 'Sợi nấm rất nhỏ' },
    { scenarioVi: 'Khi quan sát nấm không nên', answerVi: 'Ăn thử nấm lạ', explainVi: 'Nhiều nấm độc nguy hiểm' },
    { scenarioVi: 'Nấm thường mọc ở nơi', answerVi: 'Ẩm ướt, có chất hữu cơ', explainVi: 'Gỗ mục, đất ẩm' },
    { scenarioVi: 'Bào tử nấm giúp', answerVi: 'Sinh sản và phát tán', explainVi: 'Gặp điều kiện thuận lợi nảy mầm' },
  ] },
  'khtn6-bai34-thuc-vat': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng về thực vật.', facts: [
    { scenarioVi: 'Thực vật tự tổng hợp chất hữu cơ nhờ', answerVi: 'Quang hợp', explainVi: 'Dùng ánh sáng, nước, CO₂' },
    { scenarioVi: 'Cơ quan quang hợp chính của cây', answerVi: 'Lá', explainVi: 'Chứa diệp lục' },
    { scenarioVi: 'Rễ cây có chức năng', answerVi: 'Hút nước và muối khoáng', explainVi: 'Giữ cây đứng vững' },
    { scenarioVi: 'Thực vật có hoa sinh sản bằng', answerVi: 'Hạt trong quả', explainVi: 'Hoa thụ phấn tạo quả, hạt' },
    { scenarioVi: 'Dương xỉ sinh sản bằng', answerVi: 'Bào tử', explainVi: 'Không có hoa, hạt' },
  ] },
  'khtn6-bai35-thuc-hanh-quan-sat-va-phan-biet-mot-so-nhom-thuc-vat': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát đặc điểm. Ghép nhóm thực vật đúng.', facts: [
    { scenarioVi: 'Rêu là thực vật', answerVi: 'Chưa có mạch dẫn hoàn chỉnh, sinh sản bằng bào tử', explainVi: 'Sống nơi ẩm ướt' },
    { scenarioVi: 'Dương xỉ có', answerVi: 'Rễ, thân, lá thật, sinh sản bằng bào tử', explainVi: 'Lá non cuộn tròn' },
    { scenarioVi: 'Cây thông thuộc nhóm', answerVi: 'Hạt trần', explainVi: 'Hạt nằm lộ trên lá noãn hở' },
    { scenarioVi: 'Cây lúa thuộc nhóm', answerVi: 'Hạt kín', explainVi: 'Hạt nằm trong quả' },
    { scenarioVi: 'Đặc điểm phân biệt hạt kín', answerVi: 'Có hoa và quả chứa hạt', explainVi: 'Nhóm thực vật đa dạng nhất' },
  ] },
  'khtn6-bai36-dong-vat': { promptVi: 'Kính lúp bố trí sẵn, bật đèn quan sát mẫu mô hình. Ghép đáp án đúng về động vật.', facts: [
    { scenarioVi: 'Động vật dinh dưỡng theo kiểu', answerVi: 'Dị dưỡng', explainVi: 'Lấy chất hữu cơ từ sinh vật khác' },
    { scenarioVi: 'Động vật không xương sống ví dụ', answerVi: 'Ốc, giun, côn trùng', explainVi: 'Không có cột sống' },
    { scenarioVi: 'Động vật có xương sống ví dụ', answerVi: 'Cá, ếch, chim, thú', explainVi: 'Có cột sống' },
    { scenarioVi: 'Côn trùng có', answerVi: '6 chân, cơ thể 3 phần', explainVi: 'Đầu, ngực, bụng' },
    { scenarioVi: 'Chim có đặc điểm', answerVi: 'Có lông vũ, đẻ trứng', explainVi: 'Chi trước biến thành cánh' },
  ] },
  'khtn6-bai37-thuc-hanh-quan-sat-va-nhan-biet-mot-so-nhom-dong-vat-ngoai-thien-nhien': { promptVi: 'Kính lúp/cành lá bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Khi quan sát động vật ngoài thiên nhiên cần', answerVi: 'Giữ khoảng cách, không làm hại chúng', explainVi: 'Tôn trọng sinh vật' },
    { scenarioVi: 'Ghi chép quan sát gồm', answerVi: 'Nơi sống, hình dạng, cách di chuyển', explainVi: 'Đặc điểm nhận biết nhóm' },
    { scenarioVi: 'Ếch thuộc nhóm', answerVi: 'Lưỡng cư', explainVi: 'Sống cả dưới nước và trên cạn' },
    { scenarioVi: 'Cá hô hấp bằng', answerVi: 'Mang', explainVi: 'Lấy oxygen hoà tan trong nước' },
    { scenarioVi: 'Thú nuôi con bằng', answerVi: 'Sữa mẹ', explainVi: 'Đặc điểm của lớp thú' },
  ] },
  'khtn6-bai38-da-dang-sinh-hoc': { promptVi: 'Cành lá/kính lúp bố trí sẵn, bật đèn quan sát. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Đa dạng sinh học là', answerVi: 'Sự phong phú của sinh vật và hệ sinh thái', explainVi: 'Nhiều loài, nhiều môi trường sống' },
    { scenarioVi: 'Việt Nam có đa dạng sinh học cao nhờ', answerVi: 'Khí hậu nhiệt đới, địa hình đa dạng', explainVi: 'Nhiều rừng, biển, sông' },
    { scenarioVi: 'Mất đa dạng sinh học do', answerVi: 'Phá rừng, ô nhiễm, săn bắt quá mức', explainVi: 'Mất nơi sống của loài' },
    { scenarioVi: 'Bảo vệ đa dạng sinh học bằng', answerVi: 'Lập khu bảo tồn, trồng rừng', explainVi: 'Giữ nơi sống tự nhiên' },
    { scenarioVi: 'Đa dạng sinh học giúp', answerVi: 'Cung cấp thức ăn, thuốc, cân bằng tự nhiên', explainVi: 'Lợi ích cho con người' },
  ] },
  'khtn6-bai39-tim-hieu-sinh-vat-ngoai-thien-nhien': { promptVi: 'Kính lúp/thước/đồng hồ bố trí sẵn. Ghép đáp án đúng về tìm hiểu sinh vật ngoài thiên nhiên.', facts: [
    { scenarioVi: 'Khi tìm hiểu sinh vật ngoài thiên nhiên cần chuẩn bị', answerVi: 'Kính lúp, sổ ghi chép, máy ảnh', explainVi: 'Ghi lại quan sát' },
    { scenarioVi: 'Không nên', answerVi: 'Bắt, làm hại sinh vật quan sát', explainVi: 'Thả lại nơi sống nếu lỡ bắt' },
    { scenarioVi: 'Quan sát sinh vật cần ghi', answerVi: 'Thời gian, địa điểm, đặc điểm', explainVi: 'Để so sánh, báo cáo' },
    { scenarioVi: 'An toàn ngoài thiên nhiên cần', answerVi: 'Đi theo nhóm, tránh nơi nguy hiểm', explainVi: 'Không ăn quả, nấm lạ' },
    { scenarioVi: 'Kết quả tìm hiểu trình bày bằng', answerVi: 'Bảng, hình vẽ, báo cáo', explainVi: 'Chia sẻ với lớp' },
  ] },
  'khtn6-bai40-luc-la-gi': { promptVi: 'Lực kế/vật mẫu bố trí sẵn. Ghép đáp án đúng về lực.', facts: [
    { scenarioVi: 'Lực là', answerVi: 'Tác dụng đẩy hoặc kéo của vật này lên vật khác', explainVi: 'Ví dụ tay đẩy cửa' },
    { scenarioVi: 'Đơn vị đo lực', answerVi: 'Newton (N)', explainVi: 'Đo bằng lực kế' },
    { scenarioVi: 'Lực tác dụng lên vật có thể làm', answerVi: 'Vật biến dạng hoặc thay đổi chuyển động', explainVi: 'Ví dụ lò xo dãn, bóng lăn' },
    { scenarioVi: 'Tay kéo xe là lực', answerVi: 'Kéo', explainVi: 'Tác dụng kéo vật về phía tay' },
    { scenarioVi: 'Hai đội kéo co tác dụng lực', answerVi: 'Ngược chiều nhau', explainVi: 'Đội mạnh hơn thắng' },
  ] },
  'khtn6-bai41-bieu-dien-luc': { promptVi: 'Lực kế/thước bố trí sẵn. Ghép đáp án đúng về biểu diễn lực.', facts: [
    { scenarioVi: 'Lực được biểu diễn bằng', answerVi: 'Mũi tên', explainVi: 'Gốc là điểm đặt, hướng là chiều lực' },
    { scenarioVi: 'Độ dài mũi tên biểu diễn', answerVi: 'Độ lớn của lực', explainVi: 'Theo tỉ xích chọn trước' },
    { scenarioVi: 'Điểm đặt của lực là', answerVi: 'Điểm lực tác dụng lên vật', explainVi: 'Gốc của mũi tên' },
    { scenarioVi: 'Phương của lực là', answerVi: 'Đường thẳng chứa mũi tên lực', explainVi: 'Ví dụ phương ngang, phương thẳng đứng' },
    { scenarioVi: 'Lực 10 N vẽ tỉ xích 1 cm ứng 5 N có độ dài', answerVi: '2 cm', explainVi: '10 : 5 = 2 cm' },
  ] },
  'khtn6-bai43-trong-luong-luc-hap-dan': { promptVi: 'Lực kế/quả nặng/cân bố trí sẵn. Ghép đáp án đúng. g = 9,80665 m/s² là giá trị chuẩn ghi rõ.', facts: [
    { scenarioVi: 'Lực hấp dẫn của Trái Đất tác dụng lên vật gọi là', answerVi: 'Trọng lực', explainVi: 'Hướng về tâm Trái Đất' },
    { scenarioVi: 'Trọng lượng của vật là', answerVi: 'Độ lớn của trọng lực tác dụng lên vật', explainVi: 'Đơn vị newton' },
    { scenarioVi: 'Khối lượng 1 kg có trọng lượng khoảng', answerVi: '9,8 N', explainVi: 'P = m·g ≈ 1 × 9,80665 N' },
    { scenarioVi: 'Khối lượng đo bằng', answerVi: 'Cân, đơn vị kg', explainVi: 'Khác trọng lượng đo bằng lực kế' },
    { scenarioVi: 'Vật rơi xuống đất do', answerVi: 'Trọng lực kéo vật về Trái Đất', explainVi: 'Không có vật đỡ thì rơi' },
  ] },
  'khtn6-bai44-luc-ma-sat': { promptVi: 'Khối gỗ/lực kế/máng bố trí sẵn. Ghép đáp án đúng về lực ma sát.', facts: [
    { scenarioVi: 'Lực ma sát xuất hiện khi', answerVi: 'Hai bề mặt tiếp xúc, cản trở chuyển động', explainVi: 'Ví dụ bánh xe với mặt đường' },
    { scenarioVi: 'Ma sát giúp ta', answerVi: 'Đi lại không bị trượt', explainVi: 'Đế giày có rãnh tăng ma sát' },
    { scenarioVi: 'Bôi dầu mỡ vào máy móc để', answerVi: 'Giảm ma sát', explainVi: 'Máy chạy êm, ít mòn' },
    { scenarioVi: 'Rãnh trên lốp xe giúp', answerVi: 'Tăng ma sát với mặt đường', explainVi: 'Xe bám đường, phanh tốt' },
    { scenarioVi: 'Ma sát trượt xuất hiện khi', answerVi: 'Vật trượt trên bề mặt vật khác', explainVi: 'Ví dụ kéo hộp trên sàn' },
  ] },
  'khtn6-bai45-luc-can-cua-nuoc': { promptVi: 'Cốc nước/viên bi/lực kế bố trí sẵn. Ghép đáp án đúng về lực cản của nước.', facts: [
    { scenarioVi: 'Lực cản của nước tác dụng lên vật', answerVi: 'Chuyển động trong nước, ngược chiều chuyển động', explainVi: 'Làm vật chậm lại' },
    { scenarioVi: 'Thân tàu, cá có dạng thuôn giúp', answerVi: 'Giảm lực cản của nước', explainVi: 'Di chuyển dễ dàng hơn' },
    { scenarioVi: 'Vật có diện tích tiếp xúc nước lớn thì lực cản', answerVi: 'Càng lớn', explainVi: 'Ví dụ tấm ván đẩy trong nước nặng' },
    { scenarioVi: 'Dù lượn, áo phao... lực cản của không khí giúp', answerVi: 'Giảm tốc độ rơi', explainVi: 'Nguyên lí tương tự lực cản chất lưu' },
    { scenarioVi: 'Bơi nhanh cần', answerVi: 'Giảm lực cản, tăng lực đẩy của tay chân', explainVi: 'Tư thế thuôn, đạp nước mạnh' },
  ] },
  'khtn6-bai46-nang-luong-va-su-truyen-nang-luong': { promptVi: 'Đèn/cành lá bố trí sẵn, bật đèn quan sát truyền năng lượng sáng. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Năng lượng là', answerVi: 'Khả năng thực hiện công, làm thay đổi vật', explainVi: 'Ví dụ điện làm đèn sáng' },
    { scenarioVi: 'Năng lượng Mặt Trời truyền tới Trái Đất bằng', answerVi: 'Bức xạ (ánh sáng)', explainVi: 'Không cần môi trường vật chất' },
    { scenarioVi: 'Cây nhận năng lượng từ', answerVi: 'Ánh sáng Mặt Trời', explainVi: 'Quang hợp tích năng lượng' },
    { scenarioVi: 'Năng lượng có thể', answerVi: 'Truyền từ vật này sang vật khác', explainVi: 'Ví dụ bếp truyền nhiệt cho nồi' },
    { scenarioVi: 'Đơn vị đo năng lượng', answerVi: 'Jun (J)', explainVi: '1 kWh = 3,6 triệu jun' },
  ] },
  'khtn6-bai47-mot-so-dang-nang-luong': { promptVi: 'Pin/đèn/khoá bố trí sẵn, nối mạch đèn sáng (không nối sẵn). Ghép dạng năng lượng đúng.', facts: [
    { scenarioVi: 'Năng lượng của dòng điện gọi là', answerVi: 'Điện năng', explainVi: 'Làm đèn sáng, quạt quay' },
    { scenarioVi: 'Năng lượng ánh sáng gọi là', answerVi: 'Quang năng', explainVi: 'Từ Mặt Trời, bóng đèn' },
    { scenarioVi: 'Năng lượng do vật chuyển động có gọi là', answerVi: 'Động năng', explainVi: 'Xe đang chạy có động năng' },
    { scenarioVi: 'Năng lượng dự trữ trong thức ăn, nhiên liệu là', answerVi: 'Hoá năng', explainVi: 'Giải phóng khi cháy, tiêu hoá' },
    { scenarioVi: 'Năng lượng nhiệt gọi là', answerVi: 'Nhiệt năng', explainVi: 'Vật nóng có nhiệt năng lớn' },
  ] },
  'khtn6-bai48-su-chuyen-hoa-nang-luong': { promptVi: 'Pin/đèn/khoá bố trí sẵn, nối mạch quan sát đèn sáng. Ghép chuyển hoá năng lượng đúng.', facts: [
    { scenarioVi: 'Bóng đèn chuyển hoá', answerVi: 'Điện năng thành quang năng và nhiệt năng', explainVi: 'Một phần thành nhiệt hao phí' },
    { scenarioVi: 'Quạt điện chuyển hoá', answerVi: 'Điện năng thành cơ năng', explainVi: 'Cánh quạt quay' },
    { scenarioVi: 'Cây xanh chuyển hoá', answerVi: 'Quang năng thành hoá năng', explainVi: 'Quang hợp tạo chất hữu cơ' },
    { scenarioVi: 'Pin mặt trời chuyển hoá', answerVi: 'Quang năng thành điện năng', explainVi: 'Tấm pin phát điện' },
    { scenarioVi: 'Cơ thể chuyển hoá', answerVi: 'Hoá năng trong thức ăn thành cơ năng, nhiệt năng', explainVi: 'Vận động, giữ ấm' },
  ] },
  'khtn6-bai49-nang-luong-hao-phi': { promptVi: 'Pin/đèn/nhiệt kế bố trí sẵn, nối mạch đèn sáng. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Năng lượng hao phí thường chuyển thành', answerVi: 'Nhiệt năng toả ra môi trường', explainVi: 'Ví dụ bóng đèn nóng lên' },
    { scenarioVi: 'Đèn LED tiết kiệm hơn đèn sợi đốt vì', answerVi: 'Ít điện năng biến thành nhiệt hao phí', explainVi: 'Phần lớn thành ánh sáng' },
    { scenarioVi: 'Ma sát trong máy móc gây', answerVi: 'Hao phí năng lượng thành nhiệt', explainVi: 'Bôi trơn giảm hao phí' },
    { scenarioVi: 'Hiệu suất năng lượng càng cao khi', answerVi: 'Phần năng lượng có ích càng lớn', explainVi: 'Ít hao phí' },
    { scenarioVi: 'Cách giảm hao phí điện trong nhà', answerVi: 'Tắt thiết bị khi không dùng', explainVi: 'Tiết kiệm điện năng' },
  ] },
  'khtn6-bai50-nang-luong-tai-tao': { promptVi: 'Đèn/cành lá bố trí sẵn, bật đèn. Ghép đáp án đúng về năng lượng tái tạo.', facts: [
    { scenarioVi: 'Năng lượng tái tạo là năng lượng', answerVi: 'Được bổ sung liên tục từ tự nhiên', explainVi: 'Mặt Trời, gió, nước' },
    { scenarioVi: 'Pin mặt trời dùng năng lượng', answerVi: 'Ánh sáng Mặt Trời', explainVi: 'Chuyển thành điện năng' },
    { scenarioVi: 'Tuabin gió chuyển hoá', answerVi: 'Cơ năng của gió thành điện năng', explainVi: 'Cánh quạt quay máy phát' },
    { scenarioVi: 'Thuỷ điện dùng năng lượng', answerVi: 'Nước chảy từ cao xuống', explainVi: 'Quay tuabin phát điện' },
    { scenarioVi: 'Năng lượng tái tạo giúp', answerVi: 'Giảm khí thải, bảo vệ môi trường', explainVi: 'Thay thế nhiên liệu hoá thạch' },
  ] },
  'khtn6-bai51-tiet-kiem-nang-luong': { promptVi: 'Đèn/pin bố trí sẵn, bật đèn quan sát. Ghép hành động tiết kiệm năng lượng đúng.', facts: [
    { scenarioVi: 'Tiết kiệm năng lượng là', answerVi: 'Sử dụng năng lượng hiệu quả, không lãng phí', explainVi: 'Dùng đủ nhu cầu' },
    { scenarioVi: 'Tắt đèn khi ra khỏi phòng giúp', answerVi: 'Tiết kiệm điện năng', explainVi: 'Thói quen tốt' },
    { scenarioVi: 'Dùng đèn LED thay đèn sợi đốt giúp', answerVi: 'Giảm điện tiêu thụ cùng độ sáng', explainVi: 'Ít hao phí nhiệt' },
    { scenarioVi: 'Đi xe đạp, đi bộ đoạn ngắn giúp', answerVi: 'Tiết kiệm nhiên liệu, giảm khí thải', explainVi: 'Tốt cho sức khoẻ' },
    { scenarioVi: 'Tận dụng ánh sáng tự nhiên ban ngày giúp', answerVi: 'Giảm điện thắp sáng', explainVi: 'Mở cửa sổ, rèm' },
  ] },
  'khtn6-bai52-chuyen-dong-nhin-thay-cua-mat-troi-thien-the': { promptVi: 'Đèn/màn/viên bi mô hình bố trí sẵn, bật đèn. Mô hình học tập, không nhìn trực tiếp Mặt Trời. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Mặt Trời mọc ở hướng', answerVi: 'Đông', explainVi: 'Lặn ở hướng Tây' },
    { scenarioVi: 'Chuyển động nhìn thấy của Mặt Trời do', answerVi: 'Trái Đất tự quay quanh trục', explainVi: 'Ta thấy Mặt Trời di chuyển trên bầu trời' },
    { scenarioVi: 'Thiên thể là', answerVi: 'Vật thể trong vũ trụ như sao, hành tinh', explainVi: 'Mặt Trời là một ngôi sao' },
    { scenarioVi: 'Mặt Trời là', answerVi: 'Ngôi sao gần Trái Đất nhất', explainVi: 'Tự phát sáng' },
    { scenarioVi: 'Ban ngày, ban đêm luân phiên do', answerVi: 'Trái Đất tự quay', explainVi: 'Nửa hướng về Mặt Trời là ban ngày' },
  ] },
  'khtn6-bai53-mat-trang': { promptVi: 'Đèn/viên bi mô hình bố trí sẵn, bật đèn quan sát phần được chiếu sáng. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Mặt Trăng là', answerVi: 'Vệ tinh tự nhiên của Trái Đất', explainVi: 'Quay quanh Trái Đất' },
    { scenarioVi: 'Mặt Trăng phát sáng do', answerVi: 'Phản xạ ánh sáng Mặt Trời', explainVi: 'Không tự phát sáng' },
    { scenarioVi: 'Hình dạng Mặt Trăng nhìn thấy thay đổi do', answerVi: 'Phần được Mặt Trời chiếu sáng hướng về Trái Đất thay đổi', explainVi: 'Tuần trăng' },
    { scenarioVi: 'Trăng tròn khi', answerVi: 'Toàn bộ mặt hướng về Trái Đất được chiếu sáng', explainVi: 'Khoảng giữa tháng âm lịch' },
    { scenarioVi: 'Thời gian Mặt Trăng quay quanh Trái Đất khoảng', answerVi: 'Một tháng (khoảng 27–29 ngày)', explainVi: 'Chu kì tuần trăng khoảng 29,5 ngày' },
  ] },
  'khtn6-bai54-he-mat-troi': { promptVi: 'Đèn/viên bi mô hình bố trí sẵn, bật đèn. Mô hình không đúng tỉ lệ, ghi rõ học tập. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Hệ Mặt Trời gồm', answerVi: 'Mặt Trời và các thiên thể quay quanh nó', explainVi: '8 hành tinh cùng vệ tinh, tiểu hành tinh' },
    { scenarioVi: 'Hành tinh gần Mặt Trời nhất', answerVi: 'Sao Thuỷ (Mercury)', explainVi: 'Thứ tự từ Mặt Trời ra' },
    { scenarioVi: 'Trái Đất là hành tinh thứ', answerVi: 'Ba tính từ Mặt Trời', explainVi: 'Sau Sao Thuỷ, Sao Kim' },
    { scenarioVi: 'Hành tinh lớn nhất hệ Mặt Trời', answerVi: 'Sao Mộc (Jupiter)', explainVi: 'Khối lượng lớn nhất' },
    { scenarioVi: 'Các hành tinh quay quanh Mặt Trời theo', answerVi: 'Quỹ đạo gần tròn, cùng chiều', explainVi: 'Do lực hấp dẫn của Mặt Trời' },
  ] },
  'khtn6-bai55-ngan-ha': { promptVi: 'Đèn/màn/kính lúp bố trí sẵn, bật đèn. Mô hình học tập. Ghép đáp án đúng về Ngân Hà.', facts: [
    { scenarioVi: 'Ngân Hà là', answerVi: 'Thiên hà chứa Hệ Mặt Trời', explainVi: 'Tập hợp hàng trăm tỉ ngôi sao' },
    { scenarioVi: 'Hệ Mặt Trời nằm trong', answerVi: 'Một nhánh xoắn của Ngân Hà', explainVi: 'Không ở trung tâm thiên hà' },
    { scenarioVi: 'Dải sáng mờ trên bầu trời đêm gọi là', answerVi: 'Dải Ngân Hà', explainVi: 'Ánh sáng của rất nhiều sao xa' },
    { scenarioVi: 'Thiên hà là', answerVi: 'Hệ thống gồm sao, khí, bụi liên kết bằng hấp dẫn', explainVi: 'Ví dụ Ngân Hà, Tiên Nữ' },
    { scenarioVi: 'Vũ trụ gồm', answerVi: 'Rất nhiều thiên hà', explainVi: 'Ngân Hà chỉ là một thiên hà' },
  ] },
};
export const KHTN7_CONCEPT_FACTS: Record<string, { facts: ClassifyFact[]; promptVi: string }> = {
  'khtn7-bai02-nguyen-tu': { promptVi: 'Mô hình học tập, mẫu chất trên bàn gồm vô số nguyên tử (không nhìn thấy từng nguyên tử bằng kính lúp). Ghép đáp án đúng về cấu tạo nguyên tử.', facts: [
    { scenarioVi: 'Hạt mang điện tích dương trong nguyên tử', answerVi: 'Proton', explainVi: 'Proton ở hạt nhân, mang điện tích +1' },
    { scenarioVi: 'Hạt không mang điện trong hạt nhân', answerVi: 'Neutron', explainVi: 'Neutron ở hạt nhân, không mang điện' },
    { scenarioVi: 'Hạt chuyển động quanh hạt nhân, mang điện âm', answerVi: 'Electron', explainVi: 'Electron mang điện tích −1, chuyển động quanh hạt nhân' },
    { scenarioVi: 'Nguyên tử trung hòa điện khi', answerVi: 'Số proton = số electron', explainVi: 'Điện tích dương của proton cân bằng điện tích âm của electron' },
    { scenarioVi: 'Phần lớn khối lượng nguyên tử tập trung ở', answerVi: 'Hạt nhân', explainVi: 'Proton và neutron nặng hơn electron rất nhiều' },
  ] },
  'khtn7-bai03-nguyen-to-hoa-hoc': { promptVi: 'Mô hình học tập với mẫu chất thật trên bàn. Nguyên tố được xác định bởi số proton. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Kí hiệu hoá học của oxygen', answerVi: 'O', explainVi: 'Oxygen có kí hiệu O, số hiệu nguyên tử 8' },
    { scenarioVi: 'Kí hiệu hoá học của sodium (natri)', answerVi: 'Na', explainVi: 'Sodium kí hiệu Na từ tên Latin natrium' },
    { scenarioVi: 'Hai nguyên tử cùng số proton thì', answerVi: 'Cùng một nguyên tố', explainVi: 'Số proton quyết định nguyên tố; khác neutron là đồng vị' },
    { scenarioVi: 'Nguyên tố phổ biến nhất trong vỏ Trái Đất', answerVi: 'Oxygen', explainVi: 'Oxygen chiếm khoảng 46% khối lượng vỏ Trái Đất' },
    { scenarioVi: 'Kí hiệu hoá học viết đúng quy ước', answerVi: 'Chữ đầu viết hoa, chữ sau viết thường', explainVi: 'Ví dụ Fe, Cu, Na: chỉ chữ cái đầu viết hoa' },
  ] },
  'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc': { promptVi: 'Mô hình học tập, chưa có bảng tuần hoàn vật lí qua cổng trên bàn. Ghép đáp án đúng về cách sắp xếp bảng tuần hoàn.', facts: [
    { scenarioVi: 'Các nguyên tố xếp theo chiều tăng của', answerVi: 'Số hiệu nguyên tử (số proton)', explainVi: 'Bảng tuần hoàn hiện đại xếp theo số hiệu nguyên tử tăng dần' },
    { scenarioVi: 'Hàng ngang trong bảng tuần hoàn gọi là', answerVi: 'Chu kì', explainVi: 'Nguyên tố cùng chu kì có cùng số lớp electron' },
    { scenarioVi: 'Cột dọc trong bảng tuần hoàn gọi là', answerVi: 'Nhóm', explainVi: 'Nguyên tố cùng nhóm có tính chất hoá học tương tự nhau' },
    { scenarioVi: 'Nguyên tố nhóm I (trừ hydrogen) là', answerVi: 'Kim loại kiềm', explainVi: 'Li, Na, K là kim loại kiềm hoạt động mạnh' },
    { scenarioVi: 'Khí hiếm nằm ở nhóm', answerVi: 'Nhóm VIIIA (nhóm 18)', explainVi: 'He, Ne, Ar rất ít phản ứng hoá học' },
  ] },
  'khtn7-bai05-phan-tu-don-chat-hop-chat': { promptVi: 'Mô hình học tập với mẫu chất/ống nghiệm trên bàn. Ghép từng chất với phân loại đúng.', facts: [
    { scenarioVi: 'Khí oxygen O₂ là', answerVi: 'Đơn chất', explainVi: 'O₂ chỉ gồm nguyên tố oxygen' },
    { scenarioVi: 'Nước H₂O là', answerVi: 'Hợp chất', explainVi: 'H₂O gồm hai nguyên tố H và O liên kết với nhau' },
    { scenarioVi: 'Muối ăn NaCl là', answerVi: 'Hợp chất', explainVi: 'NaCl gồm sodium và chlorine' },
    { scenarioVi: 'Kim loại sắt Fe là', answerVi: 'Đơn chất', explainVi: 'Fe chỉ gồm nguyên tố sắt' },
    { scenarioVi: 'Phân tử là', answerVi: 'Hạt gồm các nguyên tử liên kết với nhau', explainVi: 'Phân tử là hạt đại diện cho chất, gồm nguyên tử liên kết' },
  ] },
  'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc': { promptVi: 'Mô hình học tập, liên kết chỉ mô phỏng bằng thẻ. Ghép đáp án đúng về liên kết ion và cộng hoá trị.', facts: [
    { scenarioVi: 'Liên kết trong NaCl chủ yếu là', answerVi: 'Liên kết ion', explainVi: 'Na nhường electron cho Cl tạo ion Na⁺ và Cl⁻ hút nhau' },
    { scenarioVi: 'Liên kết trong phân tử H₂ là', answerVi: 'Liên kết cộng hoá trị', explainVi: 'Hai nguyên tử H dùng chung cặp electron' },
    { scenarioVi: 'Nguyên tử nhường electron tạo thành', answerVi: 'Ion dương (cation)', explainVi: 'Mất electron âm nên hạt còn lại mang điện dương' },
    { scenarioVi: 'Nguyên tử nhận electron tạo thành', answerVi: 'Ion âm (anion)', explainVi: 'Nhận thêm electron nên hạt mang điện âm' },
    { scenarioVi: 'Liên kết cộng hoá trị hình thành do', answerVi: 'Dùng chung electron', explainVi: 'Các nguyên tử góp chung electron để bền hơn' },
  ] },
  'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc': { promptVi: 'Mô hình học tập, cân mẫu chất trên bàn trước khi làm thẻ. Ghép công thức/hoá trị đúng.', facts: [
    { scenarioVi: 'Hoá trị của oxygen trong hợp chất thường là', answerVi: 'II', explainVi: 'Oxygen thường có hoá trị II, ví dụ H₂O, CO₂' },
    { scenarioVi: 'Công thức của hợp chất gồm Ca (II) và O (II)', answerVi: 'CaO', explainVi: 'Tỉ lệ 1:1 vì hoá trị bằng nhau' },
    { scenarioVi: 'Công thức của hợp chất gồm Al (III) và O (II)', answerVi: 'Al₂O₃', explainVi: '2×III = 3×II theo quy tắc hoá trị' },
    { scenarioVi: 'Trong H₂SO₄, hoá trị của nhóm SO₄ là', answerVi: 'II', explainVi: 'Hai H hoá trị I nên nhóm SO₄ hoá trị II' },
    { scenarioVi: 'Khối lượng phân tử H₂O (H=1, O=16)', answerVi: '18', explainVi: 'M = 2×1 + 16 = 18 (đơn vị khối lượng nguyên tử)' },
  ] },
  'khtn7-bai10-do-thi-quang-duong-thoi-gian': { promptVi: 'Máng nghiêng/cổng quang đã bố trí sẵn để lấy số đo s, t thật. Thẻ là mô hình đồ thị s–t từ số liệu ghi rõ. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Đồ thị s–t là đoạn thẳng nằm ngang nghĩa là', answerVi: 'Vật đứng yên', explainVi: 'Quãng đường không đổi theo thời gian' },
    { scenarioVi: 'Độ dốc đồ thị s–t càng lớn thì', answerVi: 'Tốc độ càng lớn', explainVi: 'Độ dốc = Δs/Δt = tốc độ' },
    { scenarioVi: 'Đi 100 m trong 20 s, tốc độ trung bình', answerVi: '5 m/s', explainVi: 'v = s/t = 100/20 = 5 m/s' },
    { scenarioVi: 'Đồ thị s–t thẳng đi lên đều nghĩa là', answerVi: 'Chuyển động thẳng đều', explainVi: 'Tốc độ không đổi theo thời gian' },
    { scenarioVi: 'Trục tung của đồ thị s–t biểu diễn', answerVi: 'Quãng đường s', explainVi: 'Trục tung là s, trục hoành là thời gian t' },
  ] },
  'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong': { promptVi: 'Mô hình học tập an toàn giao thông, số phanh là mô hình giả định ghi rõ, không phải số đo xe thật. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Tốc độ xe tăng gấp đôi, quãng đường phanh (cùng gia tốc hãm, mô hình)', answerVi: 'Tăng gấp 4 lần', explainVi: 's = v²/(2a) tỉ lệ với bình phương tốc độ' },
    { scenarioVi: 'Khoảng cách an toàn với xe trước cần tăng khi', answerVi: 'Tốc độ càng cao', explainVi: 'Tốc độ cao cần quãng phanh dài hơn' },
    { scenarioVi: 'Thắt dây an toàn giúp', answerVi: 'Giảm chấn thương khi phanh gấp/va chạm', explainVi: 'Dây giữ người không lao về phía trước theo quán tính' },
    { scenarioVi: 'Đi xe đạp điện, mũ bảo hiểm đạt chuẩn giúp', answerVi: 'Bảo vệ đầu khi ngã/va chạm', explainVi: 'Mũ hấp thụ một phần lực va đập vào đầu' },
    { scenarioVi: 'Giữ tốc độ trong giới hạn cho phép giúp', answerVi: 'Đủ thời gian phản ứng và phanh', explainVi: 'Tốc độ thấp hơn cho quãng dừng ngắn hơn' },
  ] },
  'khtn7-bai12-song-am': { promptVi: 'Chưa có âm thoa/nguồn âm qua cổng; lực kế lò xo dao động là neo quan sát dao động, ghi rõ chạy thẻ — neo CHƯA ĐẠT. Ghép đáp án đúng về sóng âm.', facts: [
    { scenarioVi: 'Âm thanh truyền được trong', answerVi: 'Chất rắn, lỏng và khí', explainVi: 'Âm cần môi trường vật chất để truyền' },
    { scenarioVi: 'Âm thanh không truyền được trong', answerVi: 'Chân không', explainVi: 'Không có hạt vật chất dao động truyền âm' },
    { scenarioVi: 'Nguồn âm là vật', answerVi: 'Đang dao động', explainVi: 'Mọi nguồn âm đều dao động' },
    { scenarioVi: 'Tốc độ âm trong không khí ở 20 °C khoảng', answerVi: '343 m/s', explainVi: 'Giá trị gần đúng, phụ thuộc nhiệt độ' },
    { scenarioVi: 'Sóng âm là sóng', answerVi: 'Sóng dọc cơ học', explainVi: 'Hạt môi trường dao động dọc phương truyền sóng' },
  ] },
  'khtn7-bai13-do-to-va-do-cao-cua-am': { promptVi: 'Chưa có thiết bị đo âm qua cổng; neo lò xo dao động, chạy thẻ — neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Độ cao của âm phụ thuộc vào', answerVi: 'Tần số dao động', explainVi: 'Tần số càng cao âm càng cao (bổng)' },
    { scenarioVi: 'Độ to của âm phụ thuộc chủ yếu vào', answerVi: 'Biên độ dao động', explainVi: 'Biên độ càng lớn âm càng to' },
    { scenarioVi: 'Đơn vị tần số là', answerVi: 'Hertz (Hz)', explainVi: '1 Hz = 1 dao động trong 1 giây' },
    { scenarioVi: 'Dao động 440 lần trong 1 s có tần số', answerVi: '440 Hz', explainVi: 'f = số dao động/thời gian = 440 Hz' },
    { scenarioVi: 'Đơn vị đo mức cường độ âm là', answerVi: 'Decibel (dB)', explainVi: 'Mức âm đo bằng dB; âm quá to gây hại tai' },
  ] },
  'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on': { promptVi: 'Màn chắn trên bàn là neo phản xạ, chưa có thiết bị phản xạ âm qua cổng, chạy thẻ — neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Tiếng vang nghe được khi âm phản xạ đến tai', answerVi: 'Chậm hơn âm trực tiếp ít nhất khoảng 1/15 s', explainVi: 'Tai phân biệt hai âm cách nhau từ khoảng 1/15 s' },
    { scenarioVi: 'Vật liệu hấp thụ âm tốt', answerVi: 'Bông, xốp, vải dày', explainVi: 'Vật liệu mềm xốp hấp thụ âm, giảm phản xạ' },
    { scenarioVi: 'Trồng cây xanh quanh trường giúp', answerVi: 'Giảm tiếng ồn từ đường phố', explainVi: 'Tán cây hấp thụ và tán xạ một phần âm' },
    { scenarioVi: 'Tiếng ồn gây hại khi', answerVi: 'To, kéo dài, không mong muốn', explainVi: 'Ô nhiễm tiếng ồn ảnh hưởng giấc ngủ, tập trung, thính giác' },
    { scenarioVi: 'Âm phản xạ tốt trên bề mặt', answerVi: 'Cứng, nhẵn, phẳng', explainVi: 'Bề mặt cứng nhẵn phản xạ âm mạnh' },
  ] },
  'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi': { promptVi: 'Đèn quang học/màn chắn/vật chắn bố trí sẵn, bật đèn quan sát vùng tối thật trên màn. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Trong môi trường trong suốt đồng tính, ánh sáng truyền theo', answerVi: 'Đường thẳng', explainVi: 'Định luật truyền thẳng của ánh sáng' },
    { scenarioVi: 'Vùng tối là vùng', answerVi: 'Không nhận được ánh sáng từ nguồn', explainVi: 'Vật chắn che hoàn toàn ánh sáng tới vùng đó' },
    { scenarioVi: 'Vùng nửa tối xuất hiện khi nguồn sáng', answerVi: 'Có kích thước lớn', explainVi: 'Một phần nguồn bị che, một phần vẫn chiếu tới' },
    { scenarioVi: 'Hiện tượng nhật thực xảy ra khi', answerVi: 'Mặt Trăng che Mặt Trời nhìn từ Trái Đất', explainVi: 'Bóng Mặt Trăng phủ lên một phần Trái Đất' },
    { scenarioVi: 'Tia sáng được biểu diễn bằng', answerVi: 'Đường thẳng có mũi tên chỉ chiều truyền', explainVi: 'Quy ước vẽ tia sáng trong quang hình' },
  ] },
  'khtn7-bai16-su-phan-xa-anh-sang': { promptVi: 'Chưa có gương phẳng qua cổng; laser/màn là neo tia sáng, chạy thẻ — neo CHƯA ĐẠT. Bật laser quan sát tia. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Định luật phản xạ ánh sáng: góc phản xạ', answerVi: 'Bằng góc tới', explainVi: 'i′ = i, đo từ pháp tuyến' },
    { scenarioVi: 'Tia phản xạ nằm trong mặt phẳng chứa', answerVi: 'Tia tới và pháp tuyến tại điểm tới', explainVi: 'Ba tia/pháp tuyến đồng phẳng' },
    { scenarioVi: 'Phản xạ khuếch tán xảy ra trên bề mặt', answerVi: 'Gồ ghề, không nhẵn', explainVi: 'Ánh sáng phản xạ theo nhiều hướng khác nhau' },
    { scenarioVi: 'Ta nhìn thấy vật khi', answerVi: 'Ánh sáng từ vật truyền vào mắt', explainVi: 'Mắt nhận ánh sáng phản xạ/phát ra từ vật' },
    { scenarioVi: 'Góc tới đo giữa tia tới và', answerVi: 'Pháp tuyến tại điểm tới', explainVi: 'Không đo từ mặt gương' },
  ] },
  'khtn7-bai17-anh-cua-vat-qua-guong-phang': { promptVi: 'Chưa có gương phẳng qua cổng; đèn/màn/vật F là neo quang học, chạy thẻ — neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Ảnh qua gương phẳng là ảnh', answerVi: 'Ảo, cùng chiều, bằng vật', explainVi: 'Không hứng được trên màn, kích thước bằng vật' },
    { scenarioVi: 'Khoảng cách từ vật đến gương so với ảnh đến gương', answerVi: 'Bằng nhau', explainVi: 'd = d′ đối xứng qua mặt gương' },
    { scenarioVi: 'Ảnh và vật qua gương phẳng', answerVi: 'Đối xứng nhau qua mặt gương', explainVi: 'Mỗi điểm ảnh đối xứng điểm vật tương ứng' },
    { scenarioVi: 'Đặt vật gần gương hơn thì ảnh', answerVi: 'Cũng gần gương hơn, vẫn bằng vật', explainVi: 'Ảnh ảo gương phẳng luôn bằng vật' },
    { scenarioVi: 'Chữ viết trước gương phẳng nhìn trong gương sẽ', answerVi: 'Bị ngược trái–phải', explainVi: 'Ảnh gương đảo trái phải so với vật' },
  ] },
  'khtn7-bai18-nam-cham': { promptVi: 'Chưa có nam châm thanh qua cổng; máy khuấy từ có nam châm quay thật kéo cá từ, neo CHƯA ĐẠT cho bài nam châm thanh. Vặn núm khuấy quan sát cá từ quay. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nam châm hút mạnh nhất ở', answerVi: 'Hai cực của nam châm', explainVi: 'Từ tính tập trung mạnh ở hai cực' },
    { scenarioVi: 'Hai cực cùng tên của hai nam châm', answerVi: 'Đẩy nhau', explainVi: 'Cùng tên đẩy, khác tên hút' },
    { scenarioVi: 'Nam châm hút được vật bằng', answerVi: 'Sắt, thép, nickel, cobalt', explainVi: 'Vật liệu sắt từ bị nam châm hút' },
    { scenarioVi: 'Bẻ đôi một thanh nam châm thì mỗi mảnh', answerVi: 'Đều có hai cực N và S', explainVi: 'Không tách riêng được một cực từ' },
    { scenarioVi: 'La bàn chỉ hướng vì kim nam châm', answerVi: 'Định hướng theo từ trường Trái Đất', explainVi: 'Cực bắc kim la bàn hướng về phía bắc địa lí gần đúng' },
  ] },
  'khtn7-bai19-tu-truong': { promptVi: 'Máy khuấy từ tạo từ trường quay thật kéo cá từ; chưa có nam châm thanh/la bàn qua cổng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Từ trường tồn tại xung quanh', answerVi: 'Nam châm và dòng điện', explainVi: 'Cả nam châm lẫn dòng điện đều sinh từ trường' },
    { scenarioVi: 'Đường sức từ bên ngoài nam châm đi từ', answerVi: 'Cực bắc đến cực nam', explainVi: 'Quy ước chiều đường sức từ bên ngoài nam châm' },
    { scenarioVi: 'Nơi đường sức từ dày thì từ trường', answerVi: 'Mạnh hơn', explainVi: 'Mật độ đường sức biểu diễn độ mạnh từ trường' },
    { scenarioVi: 'Mạt sắt rắc quanh nam châm xếp thành', answerVi: 'Hình ảnh đường sức từ', explainVi: 'Mạt sắt định hướng theo từ trường' },
    { scenarioVi: 'Từ trường Trái Đất giúp', answerVi: 'La bàn định hướng', explainVi: 'Kim la bàn tương tác với từ trường Trái Đất' },
  ] },
  'khtn7-bai20-che-tao-nam-cham-dien-don-gian': { promptVi: 'Cuộn cảm ứng LED trên bàn không phải nam châm điện, ghi rõ; thẻ là mô hình nam châm điện, neo CHƯA ĐẠT. Nối mạch đèn sáng để thấy dòng điện thật. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nam châm điện gồm', answerVi: 'Cuộn dây dẫn quấn quanh lõi sắt non', explainVi: 'Dòng điện qua cuộn dây làm lõi sắt nhiễm từ' },
    { scenarioVi: 'Ngắt dòng điện qua cuộn dây thì nam châm điện', answerVi: 'Mất từ tính (lõi sắt non)', explainVi: 'Sắt non khử từ nhanh khi ngắt điện' },
    { scenarioVi: 'Tăng số vòng dây (cùng dòng điện) thì từ trường', answerVi: 'Mạnh hơn', explainVi: 'Nhiều vòng dây tạo từ trường mạnh hơn' },
    { scenarioVi: 'Đổi chiều dòng điện qua cuộn dây thì', answerVi: 'Hai cực nam châm điện đổi chỗ', explainVi: 'Chiều từ trường phụ thuộc chiều dòng điện' },
    { scenarioVi: 'Ứng dụng của nam châm điện', answerVi: 'Cần cẩu điện, chuông điện, rơ-le', explainVi: 'Bật/tắt từ tính bằng dòng điện' },
  ] },
  'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong': { promptVi: 'Cành lá/bình/đèn bố trí sẵn, bật đèn quan sát cây. Thẻ mô hình trao đổi chất, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Trao đổi chất gồm', answerVi: 'Lấy chất từ môi trường và thải chất ra môi trường', explainVi: 'Sinh vật trao đổi vật chất với môi trường sống' },
    { scenarioVi: 'Chuyển hoá năng lượng trong tế bào chủ yếu ở', answerVi: 'Ti thể (hô hấp tế bào)', explainVi: 'Ti thể giải phóng năng lượng từ chất hữu cơ' },
    { scenarioVi: 'Cây xanh lấy năng lượng từ', answerVi: 'Ánh sáng Mặt Trời qua quang hợp', explainVi: 'Quang hợp tích năng lượng ánh sáng vào chất hữu cơ' },
    { scenarioVi: 'Động vật lấy năng lượng từ', answerVi: 'Thức ăn', explainVi: 'Động vật dị dưỡng, lấy chất hữu cơ từ thức ăn' },
    { scenarioVi: 'Chất thải của hô hấp tế bào gồm', answerVi: 'CO₂ và nước', explainVi: 'Glucose + O₂ → CO₂ + H₂O + năng lượng' },
  ] },
  'khtn7-bai22-quang-hop-o-thuc-vat': { promptVi: 'Cành lá/đèn bố trí sẵn, bật đèn. Thẻ mô hình quang hợp ghi nhãn, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nguyên liệu của quang hợp', answerVi: 'CO₂ và nước', explainVi: 'Cây lấy CO₂ từ không khí, nước từ rễ' },
    { scenarioVi: 'Sản phẩm của quang hợp', answerVi: 'Glucose (tinh bột) và O₂', explainVi: 'Chất hữu cơ tích lũy, oxygen thải ra' },
    { scenarioVi: 'Bào quan thực hiện quang hợp', answerVi: 'Lục lạp', explainVi: 'Chứa chất diệp lục hấp thụ ánh sáng' },
    { scenarioVi: 'Quang hợp cần điều kiện', answerVi: 'Ánh sáng', explainVi: 'Không có ánh sáng cây không quang hợp được' },
    { scenarioVi: 'Khí thải ra trong quang hợp là', answerVi: 'Oxygen (O₂)', explainVi: 'O₂ từ phân li nước trong quang hợp' },
  ] },
  'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop': { promptVi: 'Đèn/cành lá/nhiệt kế bố trí sẵn, bật đèn. Thẻ mô hình yếu tố ảnh hưởng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Tăng ánh sáng (trong giới hạn) làm quang hợp', answerVi: 'Tăng cường độ', explainVi: 'Nhiều năng lượng ánh sáng hơn cho quang hợp' },
    { scenarioVi: 'Thiếu nước kéo dài làm quang hợp', answerVi: 'Giảm, cây héo', explainVi: 'Khí khổng đóng, thiếu nguyên liệu nước' },
    { scenarioVi: 'Nồng độ CO₂ quá thấp làm quang hợp', answerVi: 'Chậm lại', explainVi: 'Thiếu nguyên liệu carbon cho quang hợp' },
    { scenarioVi: 'Nhiệt độ quá cao (trên khoảng 40 °C, nhiều cây) làm quang hợp', answerVi: 'Giảm do enzyme bị ảnh hưởng', explainVi: 'Enzyme quang hợp hoạt động kém ở nhiệt độ quá cao' },
    { scenarioVi: 'Trồng cây nơi đủ sáng, tưới đủ nước giúp', answerVi: 'Quang hợp tốt, cây sinh trưởng nhanh', explainVi: 'Đủ nguyên liệu và năng lượng cho quang hợp' },
  ] },
  'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh': { promptVi: 'Mô phỏng an toàn, không tự đun cồn/iodine thật ngoài hướng dẫn giáo viên. Châm đèn mô phỏng đun cốc tới nhiệt kế tăng. Thẻ thí nghiệm tinh bột, neo CHƯA ĐẠT.', facts: [
    { scenarioVi: 'Thuốc thử nhận biết tinh bột là', answerVi: 'Dung dịch iodine', explainVi: 'Iodine làm tinh bột chuyển màu xanh tím' },
    { scenarioVi: 'Lá bịt giấy đen một phần, phần bịt sau thí nghiệm', answerVi: 'Không có tinh bột (không xanh tím với iodine)', explainVi: 'Phần không nhận ánh sáng không quang hợp tạo tinh bột' },
    { scenarioVi: 'Đun lá trong cồn nóng nhằm', answerVi: 'Tẩy màu diệp lục để dễ quan sát', explainVi: 'Lá mất màu xanh, màu iodine hiện rõ' },
    { scenarioVi: 'Cây để trong tối 1–2 ngày trước thí nghiệm nhằm', answerVi: 'Tiêu hết tinh bột dự trữ trong lá', explainVi: 'Đảm bảo tinh bột đo được là mới tạo thành' },
    { scenarioVi: 'Kết luận thí nghiệm lá bịt giấy đen', answerVi: 'Quang hợp cần ánh sáng', explainVi: 'Chỉ phần lá nhận sáng tạo tinh bột' },
  ] },
  'khtn7-bai25-ho-hap-te-bao': { promptVi: 'Cành lá/bình bố trí sẵn. Thẻ mô hình hô hấp tế bào, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Hô hấp tế bào phân giải chất nào', answerVi: 'Glucose (chất hữu cơ)', explainVi: 'Phân giải glucose giải phóng năng lượng' },
    { scenarioVi: 'Khí cần cho hô hấp tế bào hiếu khí', answerVi: 'Oxygen (O₂)', explainVi: 'O₂ là chất nhận electron cuối cùng' },
    { scenarioVi: 'Sản phẩm hô hấp tế bào', answerVi: 'CO₂, nước và năng lượng (ATP)', explainVi: 'Năng lượng dùng cho hoạt động sống' },
    { scenarioVi: 'Bào quan hô hấp tế bào chính', answerVi: 'Ti thể', explainVi: 'Ti thể là nơi hô hấp hiếu khí' },
    { scenarioVi: 'Hô hấp tế bào xảy ra ở', answerVi: 'Mọi tế bào sống, cả ngày lẫn đêm', explainVi: 'Tế bào cần năng lượng liên tục' },
  ] },
  'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao': { promptVi: 'Nhiệt kế/đèn cồn mô phỏng bố trí sẵn, đun cốc tới nhiệt kế tăng quan sát nhiệt độ. Thẻ mô hình, neo CHƯA ĐẠT.', facts: [
    { scenarioVi: 'Nhiệt độ tăng trong giới hạn làm hô hấp', answerVi: 'Tăng cường độ', explainVi: 'Enzyme hoạt động nhanh hơn khi ấm lên' },
    { scenarioVi: 'Thiếu oxygen làm hô hấp hiếu khí', answerVi: 'Giảm mạnh, tế bào thiếu năng lượng', explainVi: 'Không đủ O₂ cho hô hấp hiếu khí' },
    { scenarioVi: 'Bảo quản hạt giống khô, mát giúp', answerVi: 'Giảm hô hấp, hạt lâu hỏng', explainVi: 'Ít nước, nhiệt thấp làm hô hấp chậm' },
    { scenarioVi: 'Nồng độ CO₂ cao quanh rau quả giúp', answerVi: 'Làm chậm hô hấp, bảo quản lâu hơn', explainVi: 'CO₂ cao ức chế hô hấp' },
    { scenarioVi: 'Hạt nảy mầm hô hấp mạnh vì', answerVi: 'Cần nhiều năng lượng để sinh trưởng', explainVi: 'Mầm cần ATP cho phân chia và lớn lên' },
  ] },
  'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat': { promptVi: 'Bình/cành lá bố trí sẵn. Thẻ thí nghiệm hô hấp thực vật mô phỏng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Khí CO₂ nhận biết bằng', answerVi: 'Nước vôi trong bị vẩn đục', explainVi: 'CO₂ + Ca(OH)₂ → CaCO₃ kết tủa' },
    { scenarioVi: 'Hạt nảy mầm trong bình kín làm nước vôi đục chứng tỏ', answerVi: 'Hạt hô hấp thải CO₂', explainVi: 'CO₂ từ hô hấp của hạt' },
    { scenarioVi: 'Bình đối chứng dùng hạt đã luộc chín để', answerVi: 'Loại trừ CO₂ không do hô hấp sống', explainVi: 'Hạt chết không hô hấp' },
    { scenarioVi: 'Thực vật hô hấp vào thời gian nào', answerVi: 'Cả ngày và đêm', explainVi: 'Hô hấp tế bào diễn ra liên tục' },
    { scenarioVi: 'Để cây trong phòng ngủ kín nhiều cây ban đêm không tốt vì', answerVi: 'Cây hô hấp thải CO₂, lấy O₂', explainVi: 'Ban đêm không quang hợp bù oxygen' },
  ] },
  'khtn7-bai28-trao-doi-khi-o-sinh-vat': { promptVi: 'Cành lá/đèn bố trí sẵn, bật đèn. Thẻ mô hình trao đổi khí, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Ở lá, trao đổi khí chủ yếu qua', answerVi: 'Khí khổng', explainVi: 'Khí khổng mở/đóng điều tiết trao đổi khí' },
    { scenarioVi: 'Ở cá, trao đổi khí qua', answerVi: 'Mang', explainVi: 'Mang lấy O₂ hòa tan trong nước' },
    { scenarioVi: 'Ở người, trao đổi khí qua', answerVi: 'Phổi (phế nang)', explainVi: 'Phế nang có bề mặt lớn, mao mạch dày đặc' },
    { scenarioVi: 'Nguyên tắc trao đổi khí là', answerVi: 'Khuếch tán từ nơi nồng độ cao đến thấp', explainVi: 'Khí khuếch tán theo chênh lệch nồng độ' },
    { scenarioVi: 'Giun đất trao đổi khí qua', answerVi: 'Da ẩm', explainVi: 'O₂ khuếch tán qua da ẩm vào máu' },
  ] },
  'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat': { promptVi: 'Ống đong/bình nước/cành lá bố trí sẵn đo lượng nước. Thẻ mô hình, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nước trong cơ thể sinh vật là', answerVi: 'Dung môi và môi trường phản ứng', explainVi: 'Hòa tan chất, vận chuyển chất dinh dưỡng' },
    { scenarioVi: 'Cây thiếu nitrogen thường', answerVi: 'Lá vàng, sinh trưởng chậm', explainVi: 'N cần tạo protein và diệp lục' },
    { scenarioVi: 'Chất dinh dưỡng cung cấp năng lượng chính cho động vật', answerVi: 'Carbohydrate, lipid, protein', explainVi: 'Ba nhóm chất hữu cơ chính trong thức ăn' },
    { scenarioVi: 'Vitamin và muối khoáng cần với lượng', answerVi: 'Nhỏ nhưng không thể thiếu', explainVi: 'Thiếu gây bệnh dù cần ít' },
    { scenarioVi: 'Cây héo khi thiếu nước vì', answerVi: 'Tế bào mất sức trương', explainVi: 'Nước giữ tế bào căng, cây đứng vững' },
  ] },
  'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat': { promptVi: 'Cành lá/bình/đèn bố trí sẵn, bật đèn quan sát thoát hơi. Thẻ mô hình vận chuyển, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nước và muối khoáng từ rễ lên lá qua', answerVi: 'Mạch gỗ', explainVi: 'Mạch gỗ dẫn nước, muối khoáng đi lên' },
    { scenarioVi: 'Chất hữu cơ từ lá đến nơi cần qua', answerVi: 'Mạch rây', explainVi: 'Mạch rây dẫn chất hữu cơ' },
    { scenarioVi: 'Lực kéo nước lên cao chủ yếu do', answerVi: 'Thoát hơi nước ở lá', explainVi: 'Thoát hơi tạo lực hút cột nước trong mạch gỗ' },
    { scenarioVi: 'Rễ hút nước nhờ', answerVi: 'Lông hút tăng diện tích tiếp xúc', explainVi: 'Lông hút hấp thụ nước và muối khoáng' },
    { scenarioVi: 'Bón phân quá đậm làm cây héo vì', answerVi: 'Nước bị rút ra khỏi rễ (thẩm thấu ngược)', explainVi: 'Dung dịch đất đậm hơn dịch tế bào rễ' },
  ] },
  'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat': { promptVi: 'Ống nghiệm/cốc/pH kế bố trí sẵn. Thẻ mô hình tiêu hóa–tuần hoàn, neo CHƯA ĐẠT, không chẩn đoán. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Chất dinh dưỡng hấp thụ chủ yếu ở', answerVi: 'Ruột non', explainVi: 'Lông ruột tăng diện tích hấp thụ' },
    { scenarioVi: 'Máu vận chuyển chất dinh dưỡng nhờ', answerVi: 'Hệ tuần hoàn', explainVi: 'Tim bơm máu đi khắp cơ thể' },
    { scenarioVi: 'Nước thừa và chất thải hòa tan được thải chủ yếu qua', answerVi: 'Thận tạo nước tiểu', explainVi: 'Thận lọc máu, tạo nước tiểu' },
    { scenarioVi: 'Enzyme tiêu hóa có vai trò', answerVi: 'Phân giải thức ăn thành chất hấp thụ được', explainVi: 'Biến đổi hoá học thức ăn' },
    { scenarioVi: 'Động vật cần uống nước để', answerVi: 'Bù nước mất qua bài tiết, thoát hơi', explainVi: 'Giữ cân bằng nước trong cơ thể' },
  ] },
  'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat': { promptVi: 'Cành lá/đèn bố trí sẵn, bật đèn quan sát hướng sáng. Thẻ mô hình cảm ứng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Cảm ứng là khả năng sinh vật', answerVi: 'Tiếp nhận kích thích và phản ứng lại', explainVi: 'Giúp sinh vật thích nghi môi trường' },
    { scenarioVi: 'Ngọn cây hướng về phía ánh sáng là', answerVi: 'Tính hướng sáng', explainVi: 'Auxin phân bố không đều làm thân cong về sáng' },
    { scenarioVi: 'Rễ cây hướng xuống đất là', answerVi: 'Tính hướng trọng lực dương', explainVi: 'Rễ mọc theo chiều trọng lực' },
    { scenarioVi: 'Tập tính bẩm sinh là tập tính', answerVi: 'Sinh ra đã có, di truyền', explainVi: 'Ví dụ nhện giăng tơ, ong làm tổ' },
    { scenarioVi: 'Tập tính học được hình thành do', answerVi: 'Học tập, rèn luyện trong đời sống', explainVi: 'Ví dụ chó nghe hiệu lệnh, khỉ dùng công cụ' },
  ] },
  'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien': { promptVi: 'Đèn/cành lá bố trí sẵn, bật đèn. Thẻ ứng dụng cảm ứng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Trồng cây nơi đủ sáng, xoay chậu định kì giúp', answerVi: 'Cây mọc thẳng, không cong lệch', explainVi: 'Tránh thân cong một phía về nguồn sáng' },
    { scenarioVi: 'Dùng đèn bẫy côn trùng dựa vào', answerVi: 'Tính hướng sáng của nhiều côn trùng', explainVi: 'Côn trùng bay về phía ánh sáng đèn' },
    { scenarioVi: 'Tưới nước đều quanh gốc giúp rễ', answerVi: 'Phát triển đều, hút nước tốt', explainVi: 'Rễ hướng nước mọc tới vùng ẩm' },
    { scenarioVi: 'Huấn luyện chó nghiệp vụ dựa vào', answerVi: 'Tập tính học được', explainVi: 'Hình thành phản xạ có điều kiện qua rèn luyện' },
    { scenarioVi: 'Trồng cây leo giàn dựa vào', answerVi: 'Tính hướng tiếp xúc của tua cuốn', explainVi: 'Tua cuốn quấn quanh giá đỡ' },
  ] },
  'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat': { promptVi: 'Cành lá/đèn/đồng hồ/thước bố trí sẵn, bật đèn và bấm giờ quan sát. Thẻ thực hành mô phỏng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Thí nghiệm hướng sáng cần bố trí cây', answerVi: 'Một cây chiếu sáng một phía, một cây đối chứng sáng đều', explainVi: 'Đối chứng để kết luận ánh sáng gây cong thân' },
    { scenarioVi: 'Lá cây trinh nữ cụp lại khi chạm vào là', answerVi: 'Cảm ứng tiếp xúc', explainVi: 'Phản ứng nhanh với kích thích cơ học' },
    { scenarioVi: 'Khi làm thí nghiệm cảm ứng cần ghi lại', answerVi: 'Thời gian và mức độ phản ứng', explainVi: 'Số liệu quan sát làm bằng chứng kết luận' },
    { scenarioVi: 'Yếu tố giữ giống nhau giữa hai cây thí nghiệm/đối chứng', answerVi: 'Nước, nhiệt độ, giống cây, tuổi cây', explainVi: 'Chỉ khác yếu tố đang nghiên cứu' },
    { scenarioVi: 'Kết luận chỉ rút ra khi', answerVi: 'Kết quả lặp lại ổn định, có đối chứng', explainVi: 'Tránh kết luận từ một lần quan sát ngẫu nhiên' },
  ] },
  'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat': { promptVi: 'Thước/cành lá bố trí sẵn đo chiều dài. Thẻ mô hình sinh trưởng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Sinh trưởng là sự tăng về', answerVi: 'Kích thước và khối lượng cơ thể', explainVi: 'Do tế bào phân chia và lớn lên' },
    { scenarioVi: 'Phát triển là sự thay đổi về', answerVi: 'Cấu trúc và chức năng, hình thành cơ quan mới', explainVi: 'Ví dụ hạt nảy mầm thành cây con' },
    { scenarioVi: 'Sinh trưởng ở thực vật diễn ra chủ yếu ở', answerVi: 'Mô phân sinh đỉnh và bên', explainVi: 'Đỉnh rễ, đỉnh thân và tầng phát sinh' },
    { scenarioVi: 'Vòng đời của bướm gồm giai đoạn', answerVi: 'Trứng → sâu → nhộng → bướm', explainVi: 'Biến thái hoàn toàn' },
    { scenarioVi: 'Sinh trưởng của động vật có xương sống', answerVi: 'Hữu hạn, đến tuổi trưởng thành thì chậm/dừng', explainVi: 'Khác cây nhiều năm sinh trưởng suốt đời' },
  ] },
  'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien': { promptVi: 'Cành lá/đèn/nhiệt kế bố trí sẵn, bật đèn. Thẻ ứng dụng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Bấm ngọn cây giúp', answerVi: 'Cây ra nhiều cành bên, tán rộng', explainVi: 'Loại bỏ ưu thế ngọn, chồi bên phát triển' },
    { scenarioVi: 'Tỉa cành, tạo tán giúp cây ăn quả', answerVi: 'Nhận sáng đều, ra quả tốt hơn', explainVi: 'Ánh sáng phân bố đều trong tán' },
    { scenarioVi: 'Nuôi cá, gà cần thức ăn đủ đạm ở giai đoạn lớn nhanh vì', answerVi: 'Cần nguyên liệu tạo cơ, protein', explainVi: 'Sinh trưởng cần chất dinh dưỡng xây dựng cơ thể' },
    { scenarioVi: 'Gieo hạt đúng thời vụ giúp', answerVi: 'Hạt nảy mầm, cây sinh trưởng thuận lợi', explainVi: 'Nhiệt độ, nước, ánh sáng phù hợp' },
    { scenarioVi: 'Chiếu sáng bổ sung cho cây trồng trong nhà kính nhằm', answerVi: 'Tăng quang hợp và sinh trưởng', explainVi: 'Bù thiếu ánh sáng tự nhiên' },
  ] },
  'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat': { promptVi: 'Kính hiển vi/kính lúp/thước/cành lá bố trí sẵn quan sát mẫu. Thẻ thực hành mô phỏng, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Quan sát hạt nảy mầm cần ghi', answerVi: 'Ngày, chiều dài rễ/mầm, hình vẽ mô tả', explainVi: 'Số liệu theo thời gian cho thấy sinh trưởng' },
    { scenarioVi: 'Dụng cụ đo chiều dài mầm cây', answerVi: 'Thước kẻ', explainVi: 'Đo bằng thước, ghi đơn vị cm/mm' },
    { scenarioVi: 'Mẫu quan sát tế bào dùng', answerVi: 'Kính hiển vi', explainVi: 'Phóng đại tế bào không thấy bằng mắt thường' },
    { scenarioVi: 'So sánh cây thiếu sáng và đủ sáng nhằm thấy', answerVi: 'Ánh sáng ảnh hưởng sinh trưởng', explainVi: 'Cây thiếu sáng thường vươn dài, yếu, lá nhạt' },
    { scenarioVi: 'Báo cáo thực hành cần có', answerVi: 'Mục đích, cách làm, kết quả, kết luận', explainVi: 'Trình bày bằng chứng quan sát đầy đủ' },
  ] },
  'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat': { promptVi: 'Cành lá/bình nước bố trí sẵn (giâm cành). Thẻ mô hình sinh sản vô tính, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Sinh sản vô tính là hình thức', answerVi: 'Một cá thể tạo cá thể mới không qua thụ tinh', explainVi: 'Con giống mẹ về di truyền' },
    { scenarioVi: 'Giâm cành cây hoa hồng là sinh sản', answerVi: 'Vô tính (sinh dưỡng)', explainVi: 'Cành giâm ra rễ thành cây mới' },
    { scenarioVi: 'Trùng roi, vi khuẩn sinh sản chủ yếu bằng', answerVi: 'Phân đôi', explainVi: 'Một tế bào chia thành hai tế bào con' },
    { scenarioVi: 'Khoai tây trồng bằng củ là sinh sản', answerVi: 'Vô tính sinh dưỡng', explainVi: 'Củ là thân biến dạng mang chồi' },
    { scenarioVi: 'Ưu điểm sinh sản vô tính', answerVi: 'Nhanh, giữ nguyên đặc tính tốt của mẹ', explainVi: 'Không cần cá thể khác giới' },
  ] },
  'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat': { promptVi: 'Kính lúp/cành lá bố trí sẵn quan sát hoa/mẫu. Thẻ mô hình sinh sản hữu tính, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Sinh sản hữu tính cần sự kết hợp của', answerVi: 'Giao tử đực và giao tử cái (thụ tinh)', explainVi: 'Tạo hợp tử phát triển thành cá thể mới' },
    { scenarioVi: 'Ở thực vật có hoa, thụ phấn là', answerVi: 'Hạt phấn tiếp xúc đầu nhụy', explainVi: 'Bước trước thụ tinh trong hoa' },
    { scenarioVi: 'Hợp tử hình thành khi', answerVi: 'Tinh trùng kết hợp trứng', explainVi: 'Nhiễm sắc thể hai giao tử kết hợp' },
    { scenarioVi: 'Con sinh sản hữu tính thường', answerVi: 'Đa dạng, khác bố mẹ một phần', explainVi: 'Tổ hợp di truyền mới tạo biến dị' },
    { scenarioVi: 'Cơ quan sinh sản của cây có hoa là', answerVi: 'Hoa', explainVi: 'Nhị tạo hạt phấn, nhụy chứa noãn' },
  ] },
  'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat': { promptVi: 'Nhiệt kế/đèn/cành lá bố trí sẵn, bật đèn. Thẻ mô hình điều hoà sinh sản, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Nhiều cây ra hoa theo mùa do ảnh hưởng của', answerVi: 'Ánh sáng và nhiệt độ', explainVi: 'Độ dài ngày, nhiệt độ kích thích ra hoa' },
    { scenarioVi: 'Nuôi cá sinh sản cần điều kiện nước', answerVi: 'Nhiệt độ, oxygen, thức ăn phù hợp', explainVi: 'Môi trường tốt kích thích sinh sản' },
    { scenarioVi: 'Chiếu sáng kéo dài ngày cho gà đẻ giúp', answerVi: 'Tăng đẻ trứng trong giới hạn', explainVi: 'Ánh sáng ảnh hưởng hormone sinh sản' },
    { scenarioVi: 'Thụ tinh nhân tạo ở gia súc nhằm', answerVi: 'Nâng cao chất lượng giống, hiệu quả chăn nuôi', explainVi: 'Chọn tinh trùng giống tốt' },
    { scenarioVi: 'Điều hoà sinh sản ở người bằng biện pháp tránh thai nhằm', answerVi: 'Kế hoạch hoá gia đình, bảo vệ sức khỏe', explainVi: 'Chủ động số con và khoảng cách sinh' },
  ] },
  'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat': { promptVi: 'Kính hiển vi/cành lá/đèn bố trí sẵn, bật đèn quan sát. Thẻ mô hình thể thống nhất, neo CHƯA ĐẠT. Ghép đáp án đúng.', facts: [
    { scenarioVi: 'Cấp tổ chức nhỏ nhất của cơ thể sống là', answerVi: 'Tế bào', explainVi: 'Tế bào là đơn vị cấu trúc, chức năng của cơ thể' },
    { scenarioVi: 'Nhiều tế bào cùng chức năng hợp thành', answerVi: 'Mô', explainVi: 'Ví dụ mô biểu bì, mô cơ' },
    { scenarioVi: 'Nhiều cơ quan phối hợp thực hiện một chức năng lớn tạo', answerVi: 'Hệ cơ quan', explainVi: 'Ví dụ hệ tiêu hóa, hệ tuần hoàn' },
    { scenarioVi: 'Các hệ cơ quan trong cơ thể', answerVi: 'Phối hợp thống nhất, điều hoà lẫn nhau', explainVi: 'Thần kinh và hormone điều hoà hoạt động' },
    { scenarioVi: 'Khi một cơ quan bị bệnh, cơ thể', answerVi: 'Bị ảnh hưởng toàn thân ở mức độ khác nhau', explainVi: 'Các bộ phận liên hệ chặt chẽ với nhau' },
  ] },
};

// --- Nhiệm vụ thẻ dùng chung ---
export interface ConceptTask {
  lessonId: string;
  promptVi: string;
  slotLabelsVi: string[];
  tray: string[];
  expected: string[];
  explainVi: string;
}
export const CONCEPT_LESSON_IDS = [
  'khtn9-bai16-vong-nang-luong-trai-dat',
  'khtn9-bai31-protein',
  'khtn9-bai32-polymer',
  'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat',
  'khtn9-bai34-da-voi-silicate',
  'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon',
  'khtn9-bai51-phat-sinh-su-song',
  'khtn8-bai02-phan-ung-hoa-hoc', 'khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc', 'khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc', 'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac', 'khtn8-bai08-acid', 'khtn8-bai10-oxide', 'khtn8-bai11-muoi', 'khtn8-bai12-phan-bon-hoa-hoc', 'khtn8-bai41-moi-truong-nhan-to-sinh-thai', 'khtn8-bai42-quan-the-sinh-vat', 'khtn8-bai43-quan-xa-sinh-vat', 'khtn8-bai44-he-sinh-thai', 'khtn8-bai45-sinh-quyen', 'khtn8-bai46-can-bang-tu-nhien', 'khtn8-bai47-bao-ve-moi-truong',
  'khtn8-bai03-mol-va-ti-khoi-chat-khi','khtn8-bai15-ap-suat-tren-mot-be-mat','khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen','khtn8-bai23-tac-dung-cua-dong-dien','khtn8-bai28-su-truyen-nhiet','khtn8-bai29-su-no-vi-nhiet','khtn8-bai30-khai-quat-co-the-nguoi','khtn8-bai31-he-van-dong','khtn8-bai32-dinh-duong-tieu-hoa','khtn8-bai33-mau-he-tuan-hoan','khtn8-bai34-he-ho-hap','khtn8-bai35-he-bai-tiet','khtn8-bai36-dieu-hoa-moi-truong-trong','khtn8-bai37-he-than-kinh-giac-quan','khtn8-bai38-he-noi-tiet','khtn8-bai39-da-dieu-hoa-than-nhiet','khtn8-bai40-sinh-san-o-nguoi',
  'khtn7-bai02-nguyen-tu',
  'khtn7-bai03-nguyen-to-hoa-hoc',
  'khtn7-bai04-so-luoc-ve-bang-tuan-hoan-cac-nguyen-to-hoa-hoc',
  'khtn7-bai05-phan-tu-don-chat-hop-chat',
  'khtn7-bai06-gioi-thieu-ve-lien-ket-hoa-hoc',
  'khtn7-bai07-hoa-tri-va-cong-thuc-hoa-hoc',
  'khtn7-bai10-do-thi-quang-duong-thoi-gian',
  'khtn7-bai11-thao-luan-ve-anh-huong-cua-toc-do-trong-an-toan-giao-thong',
  'khtn7-bai12-song-am',
  'khtn7-bai13-do-to-va-do-cao-cua-am',
  'khtn7-bai14-phan-xa-am-chong-o-nhiem-tieng-on',
  'khtn7-bai15-nang-luong-anh-sang-tia-sang-vung-toi',
  'khtn7-bai16-su-phan-xa-anh-sang',
  'khtn7-bai17-anh-cua-vat-qua-guong-phang',
  'khtn7-bai18-nam-cham',
  'khtn7-bai19-tu-truong',
  'khtn7-bai20-che-tao-nam-cham-dien-don-gian',
  'khtn7-bai21-khai-quat-ve-trao-doi-chat-va-chuyen-hoa-nang-luong',
  'khtn7-bai22-quang-hop-o-thuc-vat',
  'khtn7-bai23-mot-so-yeu-to-anh-huong-den-quang-hop',
  'khtn7-bai24-thuc-hanh-chung-minh-quang-hop-o-cay-xanh',
  'khtn7-bai25-ho-hap-te-bao',
  'khtn7-bai26-mot-so-yeu-to-anh-huong-den-ho-hap-te-bao',
  'khtn7-bai27-thuc-hanh-ho-hap-o-thuc-vat',
  'khtn7-bai28-trao-doi-khi-o-sinh-vat',
  'khtn7-bai29-vai-tro-cua-nuoc-va-chat-dinh-duong-doi-voi-sinh-vat',
  'khtn7-bai30-trao-doi-nuoc-va-chat-dinh-duong-o-thuc-vat',
  'khtn7-bai31-trao-doi-nuoc-va-chat-dinh-duong-o-dong-vat',
  'khtn7-bai33-cam-ung-o-sinh-vat-va-tap-tinh-o-dong-vat',
  'khtn7-bai34-van-dung-hien-tuong-cam-ung-o-sinh-vat-vao-thuc-tien',
  'khtn7-bai35-thuc-hanh-cam-ung-o-sinh-vat',
  'khtn7-bai36-khai-quat-ve-sinh-truong-va-phat-trien-o-sinh-vat',
  'khtn7-bai37-ung-dung-sinh-truong-va-phat-trien-o-sinh-vat-vao-thuc-tien',
  'khtn7-bai38-thuc-hanh-quan-sat-mo-ta-su-sinh-truong-va-phat-trien-o-mot-so-sinh-vat',
  'khtn7-bai39-sinh-san-vo-tinh-o-sinh-vat',
  'khtn7-bai40-sinh-san-huu-tinh-o-sinh-vat',
  'khtn7-bai41-mot-so-yeu-to-anh-huong-va-dieu-hoa-dieu-khien-sinh-san-o-sinh-vat',
  'khtn7-bai42-co-the-sinh-vat-la-mot-the-thong-nhat',
] as const;


/** Vật lí 10 đợt 1: 31 bài thẻ WF-183..213, facts một nguồn, neo CHƯA ĐẠT cổng 5 trục. */
export function momentumKgMs(massKg: number, speedMs: number): number {
  if (!Number.isFinite(massKg) || !Number.isFinite(speedMs) || massKg < 0) throw new Error('momentumKgMs: khối lượng âm/NaN');
  return massKg * speedMs;
}
export function centripetalAccelMs2(speedMs: number, radiusM: number): number {
  if (!Number.isFinite(speedMs) || !Number.isFinite(radiusM) || radiusM <= 0) throw new Error('centripetalAccelMs2: bán kính phải dương');
  return (speedMs * speedMs) / radiusM;
}
export const VL10_CONCEPT_FACTS: Record<string, { facts: ClassifyFact[]; promptVi: string }> = {
  'vl10-bai01-lam-quen-voi-vat-li': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Vật lí nghiên cứu', answerVi: 'Chuyển động, lực, năng lượng và cấu trúc vật chất', explainVi: 'Đối tượng của vật lí học' },
    { scenarioVi: 'Phương pháp nghiên cứu vật lí gồm', answerVi: 'Quan sát, giả thuyết, thí nghiệm kiểm chứng', explainVi: 'Chu trình khoa học thực nghiệm' },
    { scenarioVi: 'Đại lượng đo trực tiếp bằng thước', answerVi: 'Chiều dài', explainVi: 'Thước đo độ dài' },
    { scenarioVi: 'Đơn vị SI của khối lượng', answerVi: 'Kilôgam (kg)', explainVi: 'Đơn vị cơ bản SI' },
    { scenarioVi: 'Mô hình vật lí dùng để', answerVi: 'Đơn giản hoá hiện tượng để dự đoán và giải thích', explainVi: 'Mô hình ghi rõ giả định' },
  ] },
  'vl10-bai03-thuc-hanh-tinh-sai-so-trong-phep-do': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Sai số tuyệt đối của phép đo trực tiếp gồm', answerVi: 'Sai số dụng cụ và sai số ngẫu nhiên', explainVi: 'Cộng hai thành phần sai số' },
    { scenarioVi: 'Giá trị trung bình của các lần đo', answerVi: 'Là giá trị gần đúng tốt nhất của đại lượng', explainVi: 'Trung bình cộng các lần đo' },
    { scenarioVi: 'Sai số tỉ đối càng nhỏ thì phép đo', answerVi: 'Càng chính xác', explainVi: 'Tỉ lệ sai số trên giá trị đo' },
    { scenarioVi: 'Kết quả đo ghi dạng', answerVi: 'Giá trị trung bình ± sai số tuyệt đối', explainVi: 'Kèm đơn vị đo' },
    { scenarioVi: 'Độ chia nhỏ nhất của thước càng nhỏ thì', answerVi: 'Sai số dụng cụ càng nhỏ', explainVi: 'Thước càng tinh' },
  ] },
  'vl10-bai04-do-dich-chuyen-va-quang-duong': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Độ dịch chuyển là', answerVi: 'Vectơ nối vị trí đầu tới vị trí cuối', explainVi: 'Có độ lớn và hướng' },
    { scenarioVi: 'Quãng đường đi được là', answerVi: 'Độ dài quỹ đạo vật đã đi', explainVi: 'Đại lượng vô hướng, không âm' },
    { scenarioVi: 'Vật đi một vòng kín trở về điểm đầu: độ dịch chuyển', answerVi: 'Bằng 0', explainVi: 'Vị trí đầu trùng vị trí cuối' },
    { scenarioVi: 'Độ lớn độ dịch chuyển so với quãng đường', answerVi: 'Nhỏ hơn hoặc bằng quãng đường', explainVi: 'Bằng khi đi thẳng một chiều' },
    { scenarioVi: 'Tổng hợp hai độ dịch chuyển dùng', answerVi: 'Quy tắc cộng vectơ', explainVi: 'Hình bình hành hoặc nối đuôi' },
  ] },
  'vl10-bai05-toc-do-va-van-toc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Tốc độ trung bình bằng', answerVi: 'Quãng đường chia thời gian', explainVi: 'v = s/Δt' },
    { scenarioVi: 'Vận tốc là đại lượng', answerVi: 'Vectơ, có hướng của độ dịch chuyển', explainVi: 'v = d/Δt theo vectơ' },
    { scenarioVi: 'Đơn vị SI của vận tốc', answerVi: 'Mét trên giây (m/s)', explainVi: 'Đơn vị dẫn xuất SI' },
    { scenarioVi: '72 km/h đổi ra m/s bằng', answerVi: '20 m/s', explainVi: 'Chia cho 3,6' },
    { scenarioVi: 'Vận tốc tức thời là', answerVi: 'Vận tốc tại một thời điểm xác định', explainVi: 'Giới hạn khi Δt rất nhỏ' },
  ] },
  'vl10-bai07-do-thi-do-dich-chuyen-thoi-gian': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Độ dốc đồ thị độ dịch chuyển – thời gian cho', answerVi: 'Vận tốc của vật', explainVi: 'dốc = Δd/Δt' },
    { scenarioVi: 'Đồ thị d–t là đường thẳng xiên lên: vật', answerVi: 'Chuyển động thẳng đều theo chiều dương', explainVi: 'Vận tốc không đổi dương' },
    { scenarioVi: 'Đồ thị d–t nằm ngang: vật', answerVi: 'Đứng yên', explainVi: 'Độ dịch chuyển không đổi' },
    { scenarioVi: 'Đồ thị d–t cong: vận tốc', answerVi: 'Thay đổi theo thời gian', explainVi: 'Độ dốc thay đổi' },
    { scenarioVi: 'Hai đồ thị d–t cắt nhau tại một điểm nghĩa là', answerVi: 'Hai vật gặp nhau tại thời điểm đó', explainVi: 'Cùng vị trí, cùng lúc' },
  ] },
  'vl10-bai08-chuyen-dong-bien-doi-gia-toc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Gia tốc đặc trưng cho', answerVi: 'Sự thay đổi vận tốc theo thời gian', explainVi: 'a = Δv/Δt' },
    { scenarioVi: 'Đơn vị SI của gia tốc', answerVi: 'Mét trên giây bình phương (m/s²)', explainVi: 'Đơn vị dẫn xuất' },
    { scenarioVi: 'Vật tăng tốc theo chiều dương thì gia tốc', answerVi: 'Cùng dấu với vận tốc', explainVi: 'Độ lớn vận tốc tăng' },
    { scenarioVi: 'Vật chậm dần theo chiều dương thì gia tốc', answerVi: 'Ngược dấu với vận tốc', explainVi: 'Độ lớn vận tốc giảm' },
    { scenarioVi: 'Gia tốc là đại lượng', answerVi: 'Vectơ', explainVi: 'Cùng hướng Δv' },
  ] },
  'vl10-bai09-chuyen-dong-thang-bien-doi-deu': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Chuyển động thẳng biến đổi đều có', answerVi: 'Gia tốc không đổi', explainVi: 'a = const' },
    { scenarioVi: 'Công thức vận tốc theo thời gian', answerVi: 'v = v₀ + at', explainVi: 'a không đổi' },
    { scenarioVi: 'Công thức độ dịch chuyển', answerVi: 'd = v₀t + ½at²', explainVi: 'Khi a không đổi' },
    { scenarioVi: 'Hệ thức độc lập thời gian', answerVi: 'v² − v₀² = 2ad', explainVi: 'Khử t' },
    { scenarioVi: 'Đồ thị vận tốc – thời gian là', answerVi: 'Đường thẳng có độ dốc bằng a', explainVi: 'Diện tích dưới đồ thị là độ dịch chuyển' },
  ] },
  'vl10-bai10-su-roi-tu-do': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Rơi tự do là chuyển động', answerVi: 'Chỉ dưới tác dụng của trọng lực', explainVi: 'Bỏ qua sức cản không khí, ghi giả định' },
    { scenarioVi: 'Gia tốc rơi tự do gần mặt đất khoảng', answerVi: '9,8 m/s²', explainVi: 'g ≈ 9,80665 m/s²' },
    { scenarioVi: 'Vật rơi tự do từ nghỉ: vận tốc sau t giây', answerVi: 'v = gt', explainVi: 'v₀ = 0' },
    { scenarioVi: 'Quãng đường rơi sau t giây', answerVi: 'h = ½gt²', explainVi: 'Từ nghỉ' },
    { scenarioVi: 'Trong chân không, vật nặng và nhẹ rơi', answerVi: 'Nhanh như nhau', explainVi: 'Cùng gia tốc g' },
  ] },
  'vl10-bai11-thuc-hanh-do-gia-toc-roi-tu-do': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Đo g bằng rơi tự do cần đo', answerVi: 'Độ cao rơi h và thời gian rơi t', explainVi: 'g = 2h/t²' },
    { scenarioVi: 'Cổng quang điện giúp đo', answerVi: 'Thời gian vật đi qua chính xác', explainVi: 'Giảm sai số bấm giờ tay' },
    { scenarioVi: 'Lặp lại phép đo nhiều lần để', answerVi: 'Giảm sai số ngẫu nhiên', explainVi: 'Lấy giá trị trung bình' },
    { scenarioVi: 'Sức cản không khí làm g đo được', answerVi: 'Nhỏ hơn g thật', explainVi: 'Vật rơi chậm hơn, ghi giả định' },
    { scenarioVi: 'Thả vật từ nghỉ nghĩa là', answerVi: 'Vận tốc ban đầu bằng 0', explainVi: 'Điều kiện của công thức h = ½gt²' },
  ] },
  'vl10-bai12-chuyen-dong-nem': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Ném ngang: chuyển động theo phương ngang là', answerVi: 'Thẳng đều với vận tốc v₀', explainVi: 'Bỏ qua sức cản, ghi giả định' },
    { scenarioVi: 'Ném ngang: phương thẳng đứng là', answerVi: 'Rơi tự do với gia tốc g', explainVi: 'Hai phương độc lập' },
    { scenarioVi: 'Quỹ đạo ném ngang là', answerVi: 'Một nhánh parabol', explainVi: 'Kết hợp hai chuyển động thành phần' },
    { scenarioVi: 'Thời gian ném ngang phụ thuộc', answerVi: 'Độ cao ném và g', explainVi: 't = √(2h/g)' },
    { scenarioVi: 'Tầm xa ném ngang tăng khi', answerVi: 'Vận tốc đầu hoặc độ cao tăng', explainVi: 'L = v₀√(2h/g)' },
  ] },
  'vl10-bai13-tong-hop-va-phan-tich-luc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Hợp lực của hai lực cùng phương cùng chiều', answerVi: 'Bằng tổng độ lớn hai lực', explainVi: 'F = F₁ + F₂' },
    { scenarioVi: 'Hợp lực hai lực ngược chiều', answerVi: 'Bằng hiệu độ lớn, theo chiều lực lớn hơn', explainVi: 'F = |F₁ − F₂|' },
    { scenarioVi: 'Quy tắc hình bình hành dùng để', answerVi: 'Tổng hợp hai lực đồng quy', explainVi: 'Đường chéo là hợp lực' },
    { scenarioVi: 'Vật cân bằng khi hợp lực tác dụng', answerVi: 'Bằng 0', explainVi: 'Vectơ tổng bằng không' },
    { scenarioVi: 'Phân tích một lực thành hai thành phần', answerVi: 'Theo hai phương đã chọn', explainVi: 'Ngược với tổng hợp lực' },
  ] },
  'vl10-bai14-dinh-luat-1-newton': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Định luật 1 Newton nói về', answerVi: 'Quán tính của vật', explainVi: 'Giữ nguyên trạng thái chuyển động' },
    { scenarioVi: 'Vật không chịu hợp lực sẽ', answerVi: 'Đứng yên hoặc chuyển động thẳng đều', explainVi: 'v không đổi' },
    { scenarioVi: 'Quán tính là xu hướng', answerVi: 'Giữ nguyên vận tốc của vật', explainVi: 'Khối lượng càng lớn quán tính càng lớn' },
    { scenarioVi: 'Hành khách ngã về phía trước khi xe phanh do', answerVi: 'Quán tính giữ vận tốc cũ', explainVi: 'Thân tiếp tục chuyển động về trước' },
    { scenarioVi: 'Hệ quy chiếu quán tính là hệ trong đó', answerVi: 'Định luật 1 Newton nghiệm đúng', explainVi: 'Hệ đứng yên hoặc thẳng đều' },
  ] },
  'vl10-bai15-dinh-luat-2-newton': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Định luật 2 Newton: gia tốc tỉ lệ với', answerVi: 'Hợp lực tác dụng lên vật', explainVi: 'a = F/m' },
    { scenarioVi: 'Gia tốc tỉ lệ nghịch với', answerVi: 'Khối lượng của vật', explainVi: 'm càng lớn a càng nhỏ' },
    { scenarioVi: 'Đơn vị của lực 1 N bằng', answerVi: '1 kg·m/s²', explainVi: 'Từ F = ma' },
    { scenarioVi: 'Hợp lực 10 N lên vật 2 kg cho gia tốc', answerVi: '5 m/s²', explainVi: 'a = 10/2' },
    { scenarioVi: 'Hướng của gia tốc', answerVi: 'Cùng hướng hợp lực', explainVi: 'Vectơ a cùng hướng F' },
  ] },
  'vl10-bai16-dinh-luat-3-newton': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Lực và phản lực', answerVi: 'Cùng độ lớn, ngược chiều', explainVi: 'Định luật 3 Newton' },
    { scenarioVi: 'Lực và phản lực đặt lên', answerVi: 'Hai vật khác nhau', explainVi: 'Nên không triệt tiêu nhau' },
    { scenarioVi: 'Cặp lực tương tác xuất hiện', answerVi: 'Đồng thời', explainVi: 'Không có lực nào trước' },
    { scenarioVi: 'Chân đạp đất, đất đẩy chân về trước là', answerVi: 'Phản lực của đất lên chân', explainVi: 'Giúp người đi về trước' },
    { scenarioVi: 'Tên lửa bay lên nhờ', answerVi: 'Đẩy khí xuống, khí đẩy tên lửa lên', explainVi: 'Cặp lực tương tác' },
  ] },
  'vl10-bai17-trong-luc-va-luc-cang': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Trọng lực tác dụng lên vật có độ lớn', answerVi: 'P = mg', explainVi: 'g ≈ 9,8 m/s²' },
    { scenarioVi: 'Hướng của trọng lực', answerVi: 'Thẳng đứng, hướng về tâm Trái Đất', explainVi: 'Phương dây dọi' },
    { scenarioVi: 'Lực căng dây có phương', answerVi: 'Dọc theo sợi dây', explainVi: 'Hướng ra xa vật bị kéo' },
    { scenarioVi: 'Vật treo cân bằng: lực căng bằng', answerVi: 'Trọng lượng của vật', explainVi: 'T = P khi cân bằng' },
    { scenarioVi: 'Khối lượng khác trọng lượng ở chỗ', answerVi: 'Khối lượng không đổi, trọng lượng phụ thuộc g', explainVi: 'm (kg) và P (N)' },
  ] },
  'vl10-bai18-luc-ma-sat': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Lực ma sát trượt có hướng', answerVi: 'Ngược hướng chuyển động tương đối', explainVi: 'Cản trở trượt' },
    { scenarioVi: 'Độ lớn ma sát trượt tỉ lệ với', answerVi: 'Áp lực vuông góc N', explainVi: 'F = μN' },
    { scenarioVi: 'Hệ số ma sát phụ thuộc', answerVi: 'Bản chất và tình trạng hai bề mặt', explainVi: 'Không phụ thuộc diện tích tiếp xúc (mô hình)' },
    { scenarioVi: 'Ma sát nghỉ giữ vật', answerVi: 'Không trượt khi lực kéo còn nhỏ', explainVi: 'Tự điều chỉnh tới giới hạn' },
    { scenarioVi: 'Bôi trơn làm', answerVi: 'Giảm hệ số ma sát', explainVi: 'Giảm lực cản trượt' },
  ] },
  'vl10-bai19-luc-can-va-luc-nang': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Lực cản của chất lưu có hướng', answerVi: 'Ngược hướng chuyển động của vật', explainVi: 'Cản trở chuyển động' },
    { scenarioVi: 'Lực cản tăng khi', answerVi: 'Tốc độ của vật tăng', explainVi: 'Mô hình thường tỉ lệ v², ghi giả định' },
    { scenarioVi: 'Vật rơi trong chất lưu đạt tốc độ giới hạn khi', answerVi: 'Lực cản cân bằng trọng lực trừ lực đẩy', explainVi: 'Hợp lực bằng 0' },
    { scenarioVi: 'Lực nâng trên cánh máy bay do', answerVi: 'Chênh lệch áp suất hai mặt cánh', explainVi: 'Mặt trên áp suất thấp hơn' },
    { scenarioVi: 'Hình dạng thuôn giúp', answerVi: 'Giảm lực cản', explainVi: 'Ít xoáy sau vật' },
  ] },
  'vl10-bai20-giai-bai-toan-dong-luc-hoc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Bước đầu giải bài toán động lực học', answerVi: 'Chọn hệ quy chiếu và vẽ các lực', explainVi: 'Phân tích lực đầy đủ' },
    { scenarioVi: 'Phương trình động lực học là', answerVi: 'Tổng vectơ lực bằng m nhân a', explainVi: 'ΣF = ma' },
    { scenarioVi: 'Chiếu phương trình lên trục tọa độ để', answerVi: 'Được phương trình đại số theo thành phần', explainVi: 'Chọn trục dọc hướng chuyển động' },
    { scenarioVi: 'Lực pháp tuyến vuông góc với', answerVi: 'Mặt tiếp xúc', explainVi: 'Hướng ra khỏi mặt đỡ' },
    { scenarioVi: 'Kiểm tra kết quả cần xét', answerVi: 'Đơn vị và tính hợp lí của độ lớn', explainVi: 'Tránh sai số học' },
  ] },
  'vl10-bai21-moment-luc-can-bang-vat-ran': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Moment lực bằng', answerVi: 'Lực nhân cánh tay đòn', explainVi: 'M = F·d' },
    { scenarioVi: 'Cánh tay đòn là', answerVi: 'Khoảng cách vuông góc từ trục tới giá của lực', explainVi: 'Đòn bẩy càng dài moment càng lớn' },
    { scenarioVi: 'Vật rắn cân bằng khi', answerVi: 'Tổng lực bằng 0 và tổng moment bằng 0', explainVi: 'Hai điều kiện cân bằng' },
    { scenarioVi: 'Đơn vị moment lực', answerVi: 'N·m', explainVi: 'Newton nhân mét' },
    { scenarioVi: 'Mở cửa dễ hơn khi đẩy', answerVi: 'Xa bản lề nhất', explainVi: 'Cánh tay đòn lớn nhất' },
  ] },
  'vl10-bai22-thuc-hanh-tong-hop-luc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Thí nghiệm tổng hợp lực dùng', answerVi: 'Hai lực kế kéo một vòng nhẫn cân bằng', explainVi: 'Đo độ lớn và hướng hai lực' },
    { scenarioVi: 'Khi vòng nhẫn cân bằng, hợp lực hai lực kéo', answerVi: 'Cân bằng với lực giữ thứ ba', explainVi: 'Tổng vectơ bằng 0' },
    { scenarioVi: 'Vẽ hình bình hành lực để', answerVi: 'Kiểm chứng quy tắc tổng hợp lực', explainVi: 'Đường chéo so với lực đo' },
    { scenarioVi: 'Sai số thí nghiệm đến từ', answerVi: 'Đọc lực kế và vẽ hướng lực', explainVi: 'Lặp lại và lấy trung bình' },
    { scenarioVi: 'Lực kế đo lực theo đơn vị', answerVi: 'Newton (N)', explainVi: 'Độ dãn lò xo tỉ lệ lực' },
  ] },
  'vl10-bai23-nang-luong-cong-co-hoc': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Công cơ học bằng', answerVi: 'Lực nhân quãng đường nhân cos góc', explainVi: 'A = Fs cosα' },
    { scenarioVi: 'Đơn vị công', answerVi: 'Jun (J)', explainVi: '1 J = 1 N·m' },
    { scenarioVi: 'Lực vuông góc hướng dịch chuyển thì công', answerVi: 'Bằng 0', explainVi: 'cos90° = 0' },
    { scenarioVi: 'Công âm khi lực', answerVi: 'Ngược hướng dịch chuyển', explainVi: 'cosα âm' },
    { scenarioVi: 'Năng lượng là đại lượng đặc trưng cho', answerVi: 'Khả năng sinh công', explainVi: 'Đo bằng jun' },
  ] },
  'vl10-bai24-cong-suat': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Công suất là', answerVi: 'Công thực hiện trong một đơn vị thời gian', explainVi: 'P = A/t' },
    { scenarioVi: 'Đơn vị công suất', answerVi: 'Oát (W)', explainVi: '1 W = 1 J/s' },
    { scenarioVi: 'Công suất theo lực và vận tốc', answerVi: 'P = Fv', explainVi: 'Khi lực cùng hướng vận tốc' },
    { scenarioVi: 'Máy mạnh hơn là máy', answerVi: 'Sinh công nhanh hơn', explainVi: 'Công suất lớn hơn' },
    { scenarioVi: '1 kW bằng', answerVi: '1000 W', explainVi: 'Tiền tố kilo' },
  ] },
  'vl10-bai25-dong-nang-the-nang': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Động năng của vật bằng', answerVi: '½mv²', explainVi: 'Phụ thuộc khối lượng và tốc độ' },
    { scenarioVi: 'Thế năng trọng trường bằng', answerVi: 'mgh', explainVi: 'h so với mốc thế năng đã chọn' },
    { scenarioVi: 'Độ biến thiên động năng bằng', answerVi: 'Công của hợp lực tác dụng', explainVi: 'Định lí động năng' },
    { scenarioVi: 'Mốc thế năng là', answerVi: 'Vị trí chọn làm gốc h = 0', explainVi: 'Thế năng phụ thuộc cách chọn mốc' },
    { scenarioVi: 'Vật rơi xuống: thế năng giảm, động năng', answerVi: 'Tăng', explainVi: 'Chuyển hoá năng lượng' },
  ] },
  'vl10-bai26-co-nang-bao-toan-co-nang': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Cơ năng bằng', answerVi: 'Động năng cộng thế năng', explainVi: 'W = Wđ + Wt' },
    { scenarioVi: 'Cơ năng bảo toàn khi', answerVi: 'Chỉ trọng lực (lực thế) sinh công', explainVi: 'Bỏ qua ma sát, ghi giả định' },
    { scenarioVi: 'Có ma sát thì cơ năng', answerVi: 'Giảm, chuyển thành nhiệt', explainVi: 'Không bảo toàn cơ năng' },
    { scenarioVi: 'Con lắc dao động không ma sát: cơ năng', answerVi: 'Không đổi', explainVi: 'Động năng và thế năng chuyển hoá qua lại' },
    { scenarioVi: 'Ở điểm cao nhất của vật ném lên, động năng', answerVi: 'Nhỏ nhất', explainVi: 'Tốc độ nhỏ nhất' },
  ] },
  'vl10-bai27-hieu-suat': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Hiệu suất bằng', answerVi: 'Công có ích chia công toàn phần', explainVi: 'Nhân 100%' },
    { scenarioVi: 'Hiệu suất luôn', answerVi: 'Nhỏ hơn hoặc bằng 100%', explainVi: 'Luôn có hao phí' },
    { scenarioVi: 'Phần năng lượng hao phí thường thành', answerVi: 'Nhiệt năng vô ích', explainVi: 'Ma sát, toả nhiệt' },
    { scenarioVi: 'Tăng hiệu suất bằng cách', answerVi: 'Giảm ma sát và hao phí nhiệt', explainVi: 'Bôi trơn, cách nhiệt' },
    { scenarioVi: 'Công toàn phần bằng', answerVi: 'Công có ích cộng công hao phí', explainVi: 'Bảo toàn năng lượng' },
  ] },
  'vl10-bai28-dong-luong': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Động lượng của vật bằng', answerVi: 'Khối lượng nhân vận tốc', explainVi: 'p = mv, vectơ' },
    { scenarioVi: 'Đơn vị động lượng', answerVi: 'kg·m/s', explainVi: 'Tích khối lượng và vận tốc' },
    { scenarioVi: 'Độ biến thiên động lượng bằng', answerVi: 'Xung lượng của lực', explainVi: 'Δp = FΔt' },
    { scenarioVi: 'Vật nặng chuyển động chậm có thể có động lượng', answerVi: 'Lớn nhờ khối lượng lớn', explainVi: 'p tỉ lệ m' },
    { scenarioVi: 'Hướng động lượng', answerVi: 'Cùng hướng vận tốc', explainVi: 'Vectơ p cùng hướng v' },
  ] },
  'vl10-bai29-dinh-luat-bao-toan-dong-luong': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Động lượng hệ bảo toàn khi', answerVi: 'Hệ kín, ngoại lực tổng bằng 0', explainVi: 'Hoặc xung ngoại lực không đáng kể' },
    { scenarioVi: 'Va chạm mềm: hai vật sau va chạm', answerVi: 'Dính vào nhau chuyển động cùng vận tốc', explainVi: 'Động lượng bảo toàn, động năng giảm' },
    { scenarioVi: 'Súng giật khi bắn do', answerVi: 'Bảo toàn động lượng hệ súng – đạn', explainVi: 'Động lượng tổng ban đầu bằng 0' },
    { scenarioVi: 'Va chạm đàn hồi bảo toàn', answerVi: 'Động lượng và động năng', explainVi: 'Mô hình lí tưởng, ghi giả định' },
    { scenarioVi: 'Hệ kín là hệ', answerVi: 'Không có ngoại lực hoặc ngoại lực cân bằng', explainVi: 'Nội lực không đổi tổng động lượng' },
  ] },
  'vl10-bai30-thuc-hanh-xac-dinh-dong-luong-va-cham': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Đo vận tốc xe trước và sau va chạm bằng', answerVi: 'Cổng quang điện', explainVi: 'Đo thời gian chắn sáng' },
    { scenarioVi: 'Khối lượng xe đo bằng', answerVi: 'Cân', explainVi: 'Đơn vị kilôgam' },
    { scenarioVi: 'Động lượng trước va chạm tính bằng', answerVi: 'Tổng m·v của các xe trước va chạm', explainVi: 'Cộng vectơ theo chiều' },
    { scenarioVi: 'Sai số chính của thí nghiệm', answerVi: 'Ma sát máng và đo vận tốc', explainVi: 'Làm động lượng sau nhỏ hơn' },
    { scenarioVi: 'Kết luận bảo toàn động lượng cần', answerVi: 'So sánh p trước và p sau trong sai số', explainVi: 'Chênh lệch nhỏ so với sai số' },
  ] },
  'vl10-bai31-dong-hoc-chuyen-dong-tron-deu': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Chuyển động tròn đều có tốc độ dài', answerVi: 'Không đổi', explainVi: 'Hướng vận tốc thay đổi liên tục' },
    { scenarioVi: 'Vận tốc góc ω liên hệ tốc độ dài', answerVi: 'v = ωr', explainVi: 'r là bán kính quỹ đạo' },
    { scenarioVi: 'Chu kì T là', answerVi: 'Thời gian đi hết một vòng', explainVi: 'T = 2πr/v' },
    { scenarioVi: 'Tần số f bằng', answerVi: '1/T', explainVi: 'Số vòng trong một giây' },
    { scenarioVi: 'Đơn vị vận tốc góc', answerVi: 'rad/s', explainVi: 'Radian trên giây' },
  ] },
  'vl10-bai32-luc-huong-tam-gia-toc-huong-tam': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Gia tốc hướng tâm có độ lớn', answerVi: 'v²/r', explainVi: 'Hướng vào tâm quỹ đạo' },
    { scenarioVi: 'Lực hướng tâm là', answerVi: 'Hợp lực hướng vào tâm gây chuyển động tròn', explainVi: 'Không phải loại lực mới' },
    { scenarioVi: 'Độ lớn lực hướng tâm', answerVi: 'mv²/r', explainVi: 'F = maht' },
    { scenarioVi: 'Xe qua khúc cua cần', answerVi: 'Ma sát hướng vào tâm cua', explainVi: 'Đủ lớn để không trượt ra ngoài' },
    { scenarioVi: 'Tăng tốc độ gấp đôi, lực hướng tâm cần', answerVi: 'Gấp bốn lần', explainVi: 'Tỉ lệ v²' },
  ] },
  'vl10-bai34-khoi-luong-rieng-ap-suat-chat-long': { promptVi: 'Thiết bị neo tương ứng bài đã bố trí sẵn trên bàn, thao tác thiết bị thật rồi ghép đáp án đúng. Chạy thẻ — neo CHƯA ĐẠT cổng 5 trục.', facts: [
    { scenarioVi: 'Khối lượng riêng bằng', answerVi: 'Khối lượng chia thể tích', explainVi: 'ρ = m/V' },
    { scenarioVi: 'Áp suất chất lỏng ở độ sâu h', answerVi: 'p = ρgh', explainVi: 'Cộng áp suất khí quyển nếu tính tuyệt đối' },
    { scenarioVi: 'Áp suất tại một điểm trong chất lỏng', answerVi: 'Truyền nguyên vẹn mọi hướng', explainVi: 'Định luật Pascal' },
    { scenarioVi: 'Đơn vị áp suất SI', answerVi: 'Pascal (Pa)', explainVi: '1 Pa = 1 N/m²' },
    { scenarioVi: 'Càng xuống sâu trong nước áp suất', answerVi: 'Càng lớn', explainVi: 'Tỉ lệ độ sâu h' },
  ] },
};
export function buildConceptTask(lessonId: string, seed: number): ConceptTask {
  const rand = seededRng(seed);
  switch (lessonId) {
    case 'khtn9-bai16-vong-nang-luong-trai-dat': {
      let picked = pickN(ENERGY_SOURCES, 4, rand);
      if (!picked.some((s) => s.renewable) || !picked.some((s) => !s.renewable)) {
        picked = [ENERGY_SOURCES[0], ENERGY_SOURCES[3], ...picked.slice(2)];
      }
      const expected = picked.map((s) => (s.renewable ? 'Tái tạo' : 'Không tái tạo'));
      return {
        lessonId,
        promptVi: 'Vòng năng lượng trên Trái Đất bắt đầu từ bức xạ Mặt Trời. Phân loại từng nguồn sau: tái tạo hay không tái tạo (xét thang thời gian con người sử dụng).',
        slotLabelsVi: picked.map((s) => s.nameVi),
        tray: shuffle([...expected, 'Tái tạo', 'Không tái tạo'], rand),
        expected,
        explainVi: picked.map((s) => s.explainVi).join('. ') + '.',
      };
    }
    case 'khtn9-bai31-protein': {
      const n = 3 + Math.floor(rand() * 8); // 3..10 amino acid
      const { bonds } = peptideBonds(n);
      const facts = pickN(PROTEIN_FACTS, 3, rand);
      const expected = [`${bonds} liên kết peptide`, ...facts.map((f) => f.answerVi)];
      return {
        lessonId,
        promptVi: `Protein là polymer của amino acid. Chuỗi gồm ${n} amino acid có bao nhiêu liên kết peptide? Rồi ghép từng hiện tượng với bản chất của nó.`,
        slotLabelsVi: [`Chuỗi ${n} amino acid`, ...facts.map((f) => f.scenarioVi)],
        tray: shuffle([...expected, `${n} liên kết peptide`, 'Biến tính protein', 'Thủy phân liên kết peptide'], rand),
        expected,
        explainVi: `Chuỗi ${n} amino acid có ${bonds} liên kết peptide và thải ${bonds} phân tử nước khi ngưng tụ. `
          + facts.map((f) => f.explainVi).join('. ') + '.',
      };
    }
    case 'khtn9-bai32-polymer': {
      const pairs = pickN(POLYMER_PAIRS, 4, rand);
      const expected = pairs.map((p) => p.polymerVi);
      return {
        lessonId,
        promptVi: 'Polymer gồm nhiều mắt xích (monomer) nối nhau. Ghép từng monomer với polymer tạo thành.',
        slotLabelsVi: pairs.map((p) => p.monomerVi),
        tray: shuffle([...expected, 'Polyethylene (PE)', 'Protein'], rand),
        expected,
        explainVi: pairs.map((p) => `${p.monomerVi} → ${p.polymerVi} (${p.natural ? 'polymer thiên nhiên' : 'polymer tổng hợp'})`).join('; ') + '.',
      };
    }
    case 'khtn9-bai33-khai-thac-tai-nguyen-vo-trai-dat': {
      const pairs = pickN(RESOURCE_PAIRS, 4, rand);
      const expected = pairs.map((p) => p.productVi);
      return {
        lessonId,
        promptVi: 'Ghép từng tài nguyên khoáng sản trong vỏ Trái Đất với sản phẩm chính khai thác/chế biến từ nó. Khai thác phải đi kèm bảo vệ môi trường và dùng tiết kiệm.',
        slotLabelsVi: pairs.map((p) => p.resourceVi),
        tray: shuffle([...expected, 'Nhôm (Al)', 'Thủy tinh'], rand),
        expected,
        explainVi: pairs.map((p) => `${p.resourceVi} → ${p.productVi}`).join('; ') + '.',
      };
    }
    case 'khtn9-bai34-da-voi-silicate': {
      const mass = [100, 200, 50, 500][Math.floor(rand() * 4)];
      const { massCaOg } = limestoneCalcination(mass);
      const reactions = pickN(LIMESTONE_REACTIONS, 3, rand);
      const expected = [`${massCaOg} g CaO`, ...reactions.map((r) => r.answerVi)];
      return {
        lessonId,
        promptVi: `Mô phỏng an toàn, không tự nung vôi/acid thật. Nung ${mass} g CaCO₃ tinh khiết (giả định phản ứng hoàn toàn) thu được bao nhiêu CaO? Rồi ghép từng hiện tượng với kết quả.`,
        slotLabelsVi: [`Nung ${mass} g CaCO₃`, ...reactions.map((r) => r.scenarioVi)],
        tray: shuffle([...expected, `${mass} g CaO`, 'Kết tủa CaCO₃'], rand),
        expected,
        explainVi: `CaCO₃ (M=100) → CaO (M=56) + CO₂ (M=44) nên ${mass} g CaCO₃ cho ${massCaOg} g CaO (giả định hoàn toàn, đá thật có tạp chất). `
          + reactions.map((r) => r.explainVi).join('. ') + '.',
      };
    }
    case 'khtn9-bai35-nhien-lieu-hoa-thach-chu-trinh-carbon': {
      let picked = pickN(CARBON_FLOWS, 4, rand);
      if (!picked.some((f) => f.absorbs) || !picked.some((f) => !f.absorbs)) {
        picked = [CARBON_FLOWS[0], CARBON_FLOWS[2], ...picked.slice(2)];
      }
      const expected = picked.map((f) => (f.absorbs ? 'Hấp thụ CO₂' : 'Thải CO₂'));
      return {
        lessonId,
        promptVi: 'Trong chu trình carbon, từng quá trình sau hấp thụ CO₂ khỏi khí quyển hay thải CO₂ vào khí quyển? Đốt nhiên liệu hóa thạch làm mất cân bằng chu trình vì thải carbon chôn vùi hàng triệu năm.',
        slotLabelsVi: picked.map((f) => f.processVi),
        tray: shuffle([...expected, 'Hấp thụ CO₂', 'Thải CO₂'], rand),
        expected,
        explainVi: picked.map((f) => f.explainVi).join('. ') + '.',
      };
    }
    case 'khtn9-bai51-phat-sinh-su-song': {
      const idx = pickN(LIFE_TIMELINE_VI.map((_, i) => i), 4, rand).sort((a, b) => a - b);
      const expected = idx.map((i) => LIFE_TIMELINE_VI[i]);
      return {
        lessonId,
        promptVi: 'Đây là mô hình khoa học về sự phát sinh sự sống (mốc thời gian gần đúng, còn đang được nghiên cứu). Sắp xếp 4 giai đoạn sau theo thứ tự thời gian, sớm nhất trước.',
        slotLabelsVi: ['Sớm nhất', 'Tiếp theo', 'Tiếp theo nữa', 'Muộn nhất'],
        tray: shuffle(expected, rand),
        expected,
        explainVi: `Thứ tự đúng: ${expected.join(' → ')}.`,
      };
    }

    case 'khtn8-bai03-mol-va-ti-khoi-chat-khi': case 'khtn8-bai15-ap-suat-tren-mot-be-mat': case 'khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen': case 'khtn8-bai23-tac-dung-cua-dong-dien': case 'khtn8-bai28-su-truyen-nhiet': case 'khtn8-bai29-su-no-vi-nhiet': case 'khtn8-bai30-khai-quat-co-the-nguoi': case 'khtn8-bai31-he-van-dong': case 'khtn8-bai32-dinh-duong-tieu-hoa': case 'khtn8-bai33-mau-he-tuan-hoan': case 'khtn8-bai34-he-ho-hap': case 'khtn8-bai35-he-bai-tiet': case 'khtn8-bai36-dieu-hoa-moi-truong-trong': case 'khtn8-bai37-he-than-kinh-giac-quan': case 'khtn8-bai38-he-noi-tiet': case 'khtn8-bai39-da-dieu-hoa-than-nhiet': case 'khtn8-bai40-sinh-san-o-nguoi':
    case 'khtn8-bai02-phan-ung-hoa-hoc': case 'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac':
    case 'khtn8-bai08-acid': case 'khtn8-bai10-oxide': case 'khtn8-bai11-muoi':
    case 'khtn8-bai12-phan-bon-hoa-hoc': case 'khtn8-bai41-moi-truong-nhan-to-sinh-thai':
    case 'khtn8-bai42-quan-the-sinh-vat': case 'khtn8-bai43-quan-xa-sinh-vat':
    case 'khtn8-bai44-he-sinh-thai': case 'khtn8-bai45-sinh-quyen':
    case 'khtn8-bai46-can-bang-tu-nhien': case 'khtn8-bai47-bao-ve-moi-truong': {
      const table: Record<string, { facts: ClassifyFact[]; promptVi: string }> = {
        'khtn8-bai03-mol-va-ti-khoi-chat-khi': { facts: KHTN8_D3_3, promptVi: 'Mô hình học tập, khí chỉ mô phỏng. Ở 25 °C, 1 bar, 1 mol khí chiếm khoảng 24,79 L (giả định điều kiện ghi rõ). Ghép đáp án đúng.' },
        'khtn8-bai15-ap-suat-tren-mot-be-mat': { facts: KHTN8_D3_15, promptVi: 'Dụng cụ đo lực/diện tích đã bố trí sẵn. Áp suất p = F/S, đơn vị Pa = N/m². Ghép đáp án đúng.' },
        'khtn8-bai16-ap-suat-chat-long-ap-suat-khi-quyen': { facts: KHTN8_D3_16, promptVi: 'Mô hình học tập với cốc/ống đong/thước đã bố trí sẵn, chưa có manometer thật. Áp suất chất lỏng p = ρgh (g = 9,80665 m/s²). Ghép đáp án đúng.' },
        'khtn8-bai23-tac-dung-cua-dong-dien': { facts: KHTN8_D3_23, promptVi: 'Mạch đèn đã bố trí sẵn, không nối dây/cấp nguồn sẵn. Ghép từng hiện tượng với tác dụng của dòng điện.' },
        'khtn8-bai28-su-truyen-nhiet': { facts: KHTN8_D3_28, promptVi: 'Đèn cồn/cốc/nhiệt kế đã bố trí sẵn, nhiệt chỉ mô phỏng an toàn. Ghép từng hiện tượng với hình thức truyền nhiệt.' },
        'khtn8-bai29-su-no-vi-nhiet': { facts: KHTN8_D3_29, promptVi: 'Mô hình học tập, đun nóng chỉ mô phỏng an toàn. Ghép đáp án đúng về sự nở vì nhiệt.' },
        'khtn8-bai30-khai-quat-co-the-nguoi': { facts: KHTN8_D3_30, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai31-he-van-dong': { facts: KHTN8_D3_31, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai32-dinh-duong-tieu-hoa': { facts: KHTN8_D3_32, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai33-mau-he-tuan-hoan': { facts: KHTN8_D3_33, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai34-he-ho-hap': { facts: KHTN8_D3_34, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai35-he-bai-tiet': { facts: KHTN8_D3_35, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai36-dieu-hoa-moi-truong-trong': { facts: KHTN8_D3_36, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai37-he-than-kinh-giac-quan': { facts: KHTN8_D3_37, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai38-he-noi-tiet': { facts: KHTN8_D3_38, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai39-da-dieu-hoa-than-nhiet': { facts: KHTN8_D3_39, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai40-sinh-san-o-nguoi': { facts: KHTN8_D3_40, promptVi: 'Mô hình khái niệm cơ thể người (thẻ học tập, không phải cơ thể thật, không chẩn đoán bệnh). Cốc/ống mẫu là neo quan sát mẫu. Ghép đáp án đúng.' },
        'khtn8-bai02-phan-ung-hoa-hoc': { facts: KHTN8_REACTION_SIGNS, promptVi: 'Mô phỏng an toàn, không tự làm thật. Hiện tượng nào là phản ứng hóa học (có chất mới tạo thành), hiện tượng nào không phải?' },
        'khtn8-bai07-toc-do-phan-ung-chat-xuc-tac': { facts: KHTN8_RATE_FACTORS, promptVi: 'Mỗi thay đổi sau làm tốc độ phản ứng tăng hay giảm? Xúc tác làm phản ứng nhanh hơn mà không bị tiêu hao.' },
        'khtn8-bai08-acid': { facts: KHTN8_ACID_FACTS, promptVi: 'Mô phỏng an toàn, không tự làm thật với acid. Ghép từng thí nghiệm với hiện tượng/kết quả đúng.' },
        'khtn8-bai10-oxide': { facts: KHTN8_OXIDE_FACTS, promptVi: 'Phân loại từng oxide: oxide base (thường của kim loại) hay oxide acid (thường của phi kim)?' },
        'khtn8-bai11-muoi': { facts: KHTN8_SALT_FACTS, promptVi: 'Mô phỏng an toàn. Ghép từng tình huống về muối với kết quả đúng.' },
        'khtn8-bai12-phan-bon-hoa-hoc': { facts: KHTN8_FERTILIZER_FACTS, promptVi: 'Ghép từng nội dung về phân bón hóa học với vai trò/kết quả đúng. Bón phân đúng liều, không bón thừa gây ô nhiễm.' },
        'khtn8-bai41-moi-truong-nhan-to-sinh-thai': { facts: KHTN8_ECO_FACTORS, promptVi: 'Phân loại từng nhân tố sinh thái: vô sinh (không sống) hay hữu sinh (sinh vật sống)?' },
        'khtn8-bai42-quan-the-sinh-vat': { facts: KHTN8_POPULATION_FACTS, promptVi: 'Ghép từng tình huống/khái niệm với đáp án đúng về quần thể sinh vật (số liệu là mô hình học tập).' },
        'khtn8-bai43-quan-xa-sinh-vat': { facts: KHTN8_COMMUNITY_FACTS, promptVi: 'Ghép từng nội dung với khái niệm đúng về quần xã sinh vật.' },
        'khtn8-bai44-he-sinh-thai': { facts: KHTN8_ECOSYSTEM_FACTS, promptVi: 'Ghép từng nội dung với khái niệm đúng về hệ sinh thái và chuỗi/lưới thức ăn.' },
        'khtn8-bai45-sinh-quyen': { facts: KHTN8_BIOSPHERE_FACTS, promptVi: 'Ghép từng nội dung với đáp án đúng về sinh quyển.' },
        'khtn8-bai46-can-bang-tu-nhien': { facts: KHTN8_BALANCE_FACTS, promptVi: 'Mỗi tình huống sau giữ cân bằng tự nhiên hay gây mất cân bằng? Ghép đáp án đúng.' },
        'khtn8-bai47-bao-ve-moi-truong': { facts: KHTN8_PROTECT_FACTS, promptVi: 'Hành động nào bảo vệ môi trường, hành động nào gây ô nhiễm? Ghép đáp án đúng.' },
      };
      const { facts, promptVi } = table[lessonId];
      const picked = pickN(facts, 4, rand);
      const expected = picked.map((f) => f.answerVi);
      const distractors = [...new Set(facts.map((f) => f.answerVi))].filter((a) => !expected.includes(a));
      return {
        lessonId, promptVi,
        slotLabelsVi: picked.map((f) => f.scenarioVi),
        tray: shuffle([...expected, ...distractors.slice(0, 2)], rand),
        expected,
        explainVi: picked.map((f) => f.explainVi).join('. ') + '.',
      };
    }
    case 'khtn8-bai05-bao-toan-khoi-luong-phuong-trinh-hoa-hoc': {
      const mass = [100, 50, 200][Math.floor(rand() * 3)];
      const cao = (mass * 56) / 100;
      const co2 = massConservationMissing(mass, cao);
      const expected = [`${co2} g CO₂`, '2H₂ + O₂ → 2H₂O', 'Tổng khối lượng chất phản ứng = tổng khối lượng sản phẩm'];
      return {
        lessonId,
        promptVi: `Mô phỏng an toàn, không tự nung vôi thật. Nung ${mass} g CaCO₃ thu được ${cao} g CaO và khí CO₂ thoát ra (giả định phản ứng hoàn toàn). Khối lượng CO₂ là bao nhiêu? Rồi chọn phương trình đã cân bằng và phát biểu đúng định luật bảo toàn khối lượng.`,
        slotLabelsVi: [`Khối lượng CO₂ khi nung ${mass} g CaCO₃`, 'Phương trình cân bằng của phản ứng tạo nước', 'Định luật bảo toàn khối lượng'],
        tray: shuffle([...expected, `${mass} g CO₂`, 'H₂ + O₂ → H₂O', 'Khối lượng sản phẩm luôn nhỏ hơn chất phản ứng'], rand),
        expected,
        explainVi: `m(CO₂) = ${mass} − ${cao} = ${co2} g theo bảo toàn khối lượng. Phương trình cân bằng phải có số nguyên tử mỗi nguyên tố bằng nhau hai vế: 2H₂ + O₂ → 2H₂O.`,
      };
    }
    case 'khtn8-bai06-tinh-theo-phuong-trinh-hoa-hoc': {
      const mol = [0.5, 1, 2][Math.floor(rand() * 3)];
      const h2o = stoichiometricMoles(mol, 1, 2);
      const expected = [`${h2o} mol H₂O`, 'n = m/M', 'Khối lượng mol CaCO₃ = 100 g/mol'];
      return {
        lessonId,
        promptVi: `Cho phương trình 2H₂ + O₂ → 2H₂O. Nếu có ${mol} mol O₂ phản ứng hết (giả định phản ứng hoàn toàn, H₂ dư) thì tạo thành bao nhiêu mol H₂O? Rồi chọn công thức tính số mol từ khối lượng và khối lượng mol đúng của CaCO₃ (Ca=40, C=12, O=16).`,
        slotLabelsVi: [`Số mol H₂O từ ${mol} mol O₂`, 'Công thức n theo m và M', 'M(CaCO₃)'],
        tray: shuffle([...expected, `${mol} mol H₂O`, 'n = m × M', 'Khối lượng mol CaCO₃ = 68 g/mol'], rand),
        expected,
        explainVi: `Tỉ lệ hệ số O₂ : H₂O = 1 : 2 nên n(H₂O) = ${mol} × 2 = ${h2o} mol. n = m/M. M(CaCO₃) = 40 + 12 + 16×3 = 100 g/mol.`,
      };
    }
    default: {
      const k7 = VL10_CONCEPT_FACTS[lessonId] ?? KHTN7_CONCEPT_FACTS[lessonId] ?? KHTN6_CONCEPT_FACTS[lessonId];
      if (!k7) throw new Error(`concept lesson:${lessonId}`);
      const picked = pickN(k7.facts, 4, rand);
      const expected = picked.map((f) => f.answerVi);
      const distractors = [...new Set(k7.facts.map((f) => f.answerVi))].filter((a) => !expected.includes(a));
      return {
        lessonId, promptVi: k7.promptVi,
        slotLabelsVi: picked.map((f) => f.scenarioVi),
        tray: shuffle([...expected, ...distractors.slice(0, 2)], rand),
        expected,
        explainVi: picked.map((f) => f.explainVi).join('. ') + '.',
      };
    }
  }
}

export function evaluateConceptTask(
  task: ConceptTask,
  answers: (string | null)[],
): { passed: boolean; correct: number; total: number } {
  const correct = task.expected.filter((e, i) => answers[i] === e).length;
  return { passed: correct === task.expected.length, correct, total: task.expected.length };
}
