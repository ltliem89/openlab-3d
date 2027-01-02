/**
 * Đợt 4 KHTN 9 (27/12/2026) — lõi di truyền một nguồn cho Bài 37/44/45
 * (Punnett) và 38–41 (chuỗi DNA→ARN→protein). Hiển thị, guard và chấm
 * cùng đọc lõi này; mẫu ẩn sinh từ seed chống chép đáp án.
 * Neo KNTT CHƯA KIỂM CHỨNG sách in.
 */

// --- RNG có seed (mulberry32) ---
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pickSeeded<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

// --- Punnett một cặp tính trạng (Bài 37) / giới tính (Bài 44) ---
/** Giao tử của kiểu gen 2 alen, giữ thứ tự, không gộp trùng (bảng 2×2). */
export function gametes(genotype: string): [string, string] {
  if (!/^[A-Za-z]{2}$/.test(genotype)) throw new Error(`genotype:${genotype}`);
  return [genotype[0], genotype[1]];
}
/** Chuẩn hóa kiểu gen: alen trội (hoa) đứng trước; X trước Y. */
export function normalizeGenotype(g: string): string {
  const [a, b] = [g[0], g[1]];
  const rank = (c: string) => (c === 'X' ? 0 : c === 'Y' ? 2 : c === c.toUpperCase() ? 0 : 1);
  return rank(a) <= rank(b) ? a + b : b + a;
}
export interface PunnettResult {
  cells: string[]; // 4 ô, hàng = giao tử bố/mẹ 1, cột = giao tử 2
  genotypeCounts: Record<string, number>;
  dominantPhenotype: number; // số ô có alen trội (hoa) — 0 với XX/XY
  recessivePhenotype: number;
}
export function punnett(parent1: string, parent2: string): PunnettResult {
  const g1 = gametes(parent1), g2 = gametes(parent2);
  const cells = g1.flatMap((a) => g2.map((b) => normalizeGenotype(a + b)));
  const genotypeCounts: Record<string, number> = {};
  for (const c of cells) genotypeCounts[c] = (genotypeCounts[c] ?? 0) + 1;
  const dominant = cells.filter((c) => /[A-Z]/.test(c[0]) && c[0] !== 'X' && c[0] !== 'Y').length;
  return { cells, genotypeCounts, dominantPhenotype: dominant, recessivePhenotype: 4 - dominant };
}
/** Bài 44: XX × XY → 2 XX : 2 XY (1:1). */
export function sexCross(): PunnettResult {
  return punnett('XX', 'XY');
}

// --- Bài 45: liên kết vs phân li độc lập, cùng dữ kiện ---
export interface LinkageResult {
  linkedGametes: string[];      // AB, ab (không hoán vị — ghi giả định)
  independentGametes: string[]; // AB, Ab, aB, ab
  linkedOffspring: Record<string, number>;      // lai phân tích × ab/ab, 2 loại
  independentOffspring: Record<string, number>; // 4 loại tỉ lệ bằng nhau
}
export function linkageVsIndependent(): LinkageResult {
  const linkedGametes = ['AB', 'ab'];
  const independentGametes = ['AB', 'Ab', 'aB', 'ab'];
  const cross = (gs: string[]) => {
    const out: Record<string, number> = {};
    for (const g of gs) {
      const child = normalizeGenotype(g[0] + 'a') + normalizeGenotype(g[1] + 'b');
      out[child] = (out[child] ?? 0) + 1;
    }
    return out;
  };
  return {
    linkedGametes, independentGametes,
    linkedOffspring: cross(linkedGametes),
    independentOffspring: cross(independentGametes),
  };
}

// --- Chuỗi DNA một nguồn (Bài 38–41) ---
export type Base = 'A' | 'T' | 'G' | 'C';
const COMPLEMENT: Record<string, string> = { A: 'T', T: 'A', G: 'C', C: 'G' };
export function complementBase(b: string): string {
  const c = COMPLEMENT[b];
  if (!c) throw new Error(`base:${b}`);
  return c;
}
/** Mạch bổ sung theo từng vị trí. Quy ước chiều ghi tại prompt: mạch
 * cho sẵn/khuôn đọc 3′→5′ trái→phải, mạch mới tạo thành đọc 5′→3′
 * trái→phải (Bài 38 lắp cặp, Bài 39 tái bản). */
export function complementStrand(seq: string): string {
  return [...seq].map(complementBase).join('');
}
/** Phiên mã: mạch khuôn DNA 3′→5′ → mRNA 5′→3′ (A→U, T→A, G→C, C→G). */
export function transcribe(templateDna: string): string {
  return [...templateDna].map((b) => (b === 'A' ? 'U' : complementBase(b))).join('');
}
/** Mạch mã hóa (coding) → mRNA giống hệt trừ T→U. */
export function codingToMrna(codingDna: string): string {
  return codingDna.replace(/T/g, 'U');
}
// Bảng mã di truyền chuẩn (codon mRNA → axit amin, tên tiếng Việt rút gọn).
export const CODON_TABLE: Record<string, string> = {
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile', AUG: 'Met',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  UAU: 'Tyr', UAC: 'Tyr', UAA: 'Kết thúc', UAG: 'Kết thúc',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  UGU: 'Cys', UGC: 'Cys', UGA: 'Kết thúc', UGG: 'Trp',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};
/** Dịch mã: dừng tại codon kết thúc đầu tiên (gồm nó trong kết quả). */
export function translate(mrna: string): string[] {
  const out: string[] = [];
  for (let i = 0; i + 3 <= mrna.length; i += 3) {
    const aa = CODON_TABLE[mrna.slice(i, i + 3)];
    if (!aa) throw new Error(`codon:${mrna.slice(i, i + 3)}`);
    out.push(aa);
    if (aa === 'Kết thúc') break;
  }
  return out;
}
export type MutationEffect = 'silent' | 'missense' | 'nonsense' | 'frameshift' | 'none';
export interface MutationResult {
  mutatedCoding: string;
  originalProtein: string[];
  mutatedProtein: string[];
  effect: MutationEffect;
  effectVi: string;
}
/**
 * Bài 41: hậu quả suy từ chuỗi thật. Đột biến trên mạch mã hóa:
 * thay 1 base tại vị trí pos, hoặc thêm/mất 1 base (dịch khung).
 */
export function applyMutation(
  codingDna: string,
  kind: 'substitute' | 'insert' | 'delete',
  pos: number,
  newBase?: string,
): MutationResult {
  let mutated: string;
  if (kind === 'substitute') mutated = codingDna.slice(0, pos) + newBase + codingDna.slice(pos + 1);
  else if (kind === 'insert') mutated = codingDna.slice(0, pos) + newBase + codingDna.slice(pos);
  else mutated = codingDna.slice(0, pos) + codingDna.slice(pos + 1);
  const originalProtein = translate(codingToMrna(codingDna));
  const mutatedProtein = translate(codingToMrna(mutated));
  let effect: MutationEffect;
  if (kind !== 'substitute') effect = 'frameshift';
  else if (mutatedProtein.join() === originalProtein.join()) effect = 'silent';
  else if (mutatedProtein.includes('Kết thúc')
    && mutatedProtein.indexOf('Kết thúc') < originalProtein.length - 1) effect = 'nonsense';
  else effect = 'missense';
  const effectVi = {
    silent: 'Đột biến đồng nghĩa: axit amin không đổi',
    missense: 'Đột biến sai nghĩa: đổi một axit amin',
    nonsense: 'Đột biến vô nghĩa: xuất hiện codon kết thúc sớm, protein ngắn lại',
    frameshift: 'Đột biến dịch khung: toàn bộ axit amin sau vị trí đột biến thay đổi',
    none: 'Không đổi',
  }[effect];
  return { mutatedCoding: mutated, originalProtein, mutatedProtein, effect, effectVi };
}

// --- Mẫu ẩn có seed + nhiệm vụ kéo thả dùng chung cho modal/guard ---
export interface CardTask {
  lessonId: string;
  seed: number;
  promptVi: string;
  /** Nhãn từng ô cần điền (vd mạch khuôn, giao tử hàng/cột). */
  slotLabelsVi: string[];
  /** Đáp án đúng từng ô từ lõi — modal không hiện, chỉ chấm. */
  expected: string[];
  /** Khay thẻ (đã trộn theo seed, có thẻ nhiễu). */
  tray: string[];
  explainVi: string;
}
function shuffled(rng: () => number, arr: string[]): string[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const BASES = ['A', 'T', 'G', 'C'];
function randomDna(rng: () => number, len: number): string {
  return Array.from({ length: len }, () => pickSeeded(rng, BASES)).join('');
}
/** Chuỗi mã hóa bắt đầu ATG, kết thúc TAA, giữa không codon kết thúc. */
function randomCodingDna(rng: () => number, codons: number): string {
  const stops = new Set(['TAA', 'TAG', 'TGA']);
  let mid = '';
  while (mid.length < (codons - 2) * 3) {
    const c = randomDna(rng, 3);
    if (!stops.has(c)) mid += c;
  }
  return 'ATG' + mid + 'TAA';
}


// --- Đợt 7: mô hình Sinh còn lại (Bài 36,42,43,46,47,48,49,50) ---
/** Bộ NST lưỡng bội 2n: n cặp tương đồng, giao tử n. Số 2n đặc trưng loài,
 * không suy mức tiến hóa từ số lượng NST. */
export function chromosomeSet(diploid: number): { pairs: number; gamete: number } {
  if (diploid <= 0 || diploid % 2 !== 0) throw new Error(`2n:${diploid}`);
  return { pairs: diploid / 2, gamete: diploid / 2 };
}
/** Nguyên phân: 1 tế bào 2n → 2 tế bào con 2n. Giảm phân: 1 tế bào 2n →
 * 4 tế bào con n (kèm trao đổi chéo/phân li độc lập tạo biến dị tổ hợp). */
export function cellDivision(diploid: number) {
  chromosomeSet(diploid);
  return {
    mitosis: { daughters: 2, chromosomesEach: diploid },
    meiosis: { daughters: 4, chromosomesEach: diploid / 2 },
  };
}
export type ChromosomalMutation = 'Mất đoạn' | 'Lặp đoạn' | 'Đảo đoạn' | 'Chuyển đoạn';
/** Đột biến cấu trúc NST trên dãy đoạn gene mẫu (mô hình). */
export function chromosomalMutation(
  segments: string,
  kind: ChromosomalMutation,
  partner = 'GHIK',
): string {
  const s = [...segments];
  if (kind === 'Mất đoạn') return s.filter((_, i) => i !== 2 && i !== 3).join('');
  if (kind === 'Lặp đoạn') return segments.slice(0, 4) + segments.slice(2, 4) + segments.slice(4);
  if (kind === 'Đảo đoạn') return segments.slice(0, 2) + segments.slice(2, 5).split('').reverse().join('') + segments.slice(5);
  // Chuyển đoạn thật: trao đổi đoạn giữa hai NST KHÔNG tương đồng.
  // ABCDEF + GHIK -> ABCIK + GHDEF (đoạn DEF đổi chỗ với IK).
  const a = segments.slice(0, 3) + partner.slice(2);
  const b = partner.slice(0, 2) + segments.slice(3);
  return `${a} + ${b}`;
}
/** Lệch bội: thêm/mất 1 NST → 2n+1 / 2n-1. */
export function aneuploidy(diploid: number, delta: 1 | -1): number { return diploid + delta; }
/** Phả hệ mức THCS: xác suất con biểu hiện tính trạng lặn/trội từ Punnett.
 * Không chẩn đoán cá nhân thật. */
export function pedigreeRisk(p1: string, p2: string): { affectedPct: number } {
  const r = punnett(p1, p2);
  return { affectedPct: (r.recessivePhenotype / 4) * 100 };
}
/** Tần số alen A trong quần thể: p = (2·AA + Aa) / (2·tổng), q = 1-p. */
export function alleleFrequency(aaDom: number, het: number, aaRec: number): { p: number; q: number } {
  const total = aaDom + het + aaRec;
  if (![aaDom, het, aaRec].every((x) => Number.isFinite(x) && x >= 0) || total <= 0) {
    throw new Error(`alleleFrequency: số cá thể phải >= 0 và tổng > 0 (${aaDom},${het},${aaRec})`);
  }
  const p = (2 * aaDom + het) / (2 * total);
  return { p, q: 1 - p };
}
/** Chọn lọc một thế hệ (tham số giả định ghi nhãn): p' theo độ thích nghi. */
export function selectionNextP(p: number, wA: number, wa: number): number {
  const q = 1 - p;
  return (p * wA) / (p * wA + q * wa);
}
export const GENETIC_TECH: { scenarioVi: string; answerVi: string }[] = [
  { scenarioVi: 'Đưa gene insulin người vào vi khuẩn để sản xuất insulin', answerVi: 'Kĩ thuật di truyền (DNA tái tổ hợp)' },
  { scenarioVi: 'Nhân bản nhiều bản sao một đoạn DNA trong ống nghiệm', answerVi: 'PCR' },
  { scenarioVi: 'So sánh các đoạn DNA lặp để nhận dạng cá thể', answerVi: 'Dấu vân tay DNA' },
  { scenarioVi: 'Đưa gene Bt vào cây trồng để cây chống sâu hại', answerVi: 'Cây trồng biến đổi gene (GMO)' },
];
export const EVOLUTION_MECHANISMS: { scenarioVi: string; answerVi: string }[] = [
  { scenarioVi: 'Một alen mới xuất hiện do thay đổi trình tự DNA', answerVi: 'Đột biến' },
  { scenarioVi: 'Cá thể từ quần thể khác nhập cư mang alen mới vào', answerVi: 'Dòng gene' },
  { scenarioVi: 'Quần thể nhỏ mất ngẫu nhiên một alen sau thiên tai', answerVi: 'Phiêu bạt di truyền' },
  { scenarioVi: 'Cá thể có tính trạng thích nghi sống sót, sinh sản nhiều hơn', answerVi: 'Chọn lọc tự nhiên' },
  { scenarioVi: 'Hai quần thể bị sông lớn ngăn cách, không giao phối với nhau', answerVi: 'Cách li sinh sản' },
];
export const HEREDITY_EXAMPLES: { scenarioVi: string; answerVi: string }[] = [
  { scenarioVi: 'Con có nhóm máu giống bố mẹ', answerVi: 'Di truyền' },
  { scenarioVi: 'Cây cùng giống trồng thiếu dinh dưỡng thì thấp hơn cây đủ dinh dưỡng', answerVi: 'Biến dị (thường biến)' },
  { scenarioVi: 'Anh em cùng bố mẹ khác nhau về chiều cao, màu da', answerVi: 'Biến dị' },
  { scenarioVi: 'Hạt đậu vàng lai cho đời con vẫn hạt vàng', answerVi: 'Di truyền' },
];
function pickN<T>(rng: () => number, arr: readonly T[], n: number): T[] {
  const idx = shuffled(rng, arr.map((_, i) => String(i))).slice(0, n).map(Number);
  return idx.map((i) => arr[i]);
}

export function buildGeneticsTask(lessonId: string, seed: number): CardTask {
  const rng = seededRng(seed);
  switch (lessonId) {
    case 'khtn9-bai37-quy-luat-mendel': {
      const [p1, p2] = pickSeeded(rng, [['Aa', 'Aa'], ['Aa', 'aa'], ['AA', 'Aa'], ['Aa', 'AA']] as const);
      const r = punnett(p1, p2);
      return {
        lessonId, seed,
        promptVi: `Lai ${p1} × ${p2} (A trội hoàn toàn). Kéo thẻ kiểu gen vào 4 ô Punnett: hàng là giao tử ${gametes(p1).join(', ')}, cột là giao tử ${gametes(p2).join(', ')}.`,
        slotLabelsVi: r.cells.map((_, i) => `Ô ${i + 1}`),
        expected: r.cells,
        tray: shuffled(rng, [...r.cells, 'AA', 'Aa', 'aa'].slice(0, 7)),
        explainVi: `Tỉ lệ kiểu gen ${Object.entries(r.genotypeCounts).map(([k, v]) => `${v} ${k}`).join(' : ')}; kiểu hình trội : lặn = ${r.dominantPhenotype} : ${r.recessivePhenotype}.`,
      };
    }
    case 'khtn9-bai44-nst-gioi-tinh': {
      const r = sexCross();
      return {
        lessonId, seed,
        promptVi: 'Mẹ XX × bố XY. Kéo thẻ vào 4 ô Punnett: hàng giao tử mẹ X, X; cột giao tử bố X, Y.',
        slotLabelsVi: r.cells.map((_, i) => `Ô ${i + 1}`),
        expected: r.cells,
        tray: shuffled(rng, [...r.cells, 'XX', 'XY', 'YY']),
        explainVi: '2 XX : 2 XY — tỉ lệ giới tính xấp xỉ 1 : 1, bố quyết định giới tính con qua giao tử X hoặc Y.',
      };
    }
    case 'khtn9-bai45-di-truyen-lien-ket': {
      const r = linkageVsIndependent();
      // Lai phân tích cá thể AB/ab (liên kết, không hoán vị) × ab/ab:
      // chỉ 2 loại con. Học sinh điền giao tử của cá thể dị hợp kép.
      return {
        lessonId, seed,
        promptVi: 'Hai gene A, B cùng nằm trên một NST theo kiểu AB/ab, giả định không hoán vị. Kéo 2 thẻ giao tử mà cá thể này tạo ra (lai phân tích cho 2 loại con, khác phân li độc lập cho 4 loại).',
        slotLabelsVi: ['Giao tử 1', 'Giao tử 2'],
        expected: r.linkedGametes,
        tray: shuffled(rng, [...r.independentGametes]),
        explainVi: `Liên kết: giao tử AB, ab → con ${Object.keys(r.linkedOffspring).join(', ')} (2 loại). Phân li độc lập sẽ cho 4 giao tử AB, Ab, aB, ab → 4 loại con tỉ lệ bằng nhau.`,
      };
    }
    case 'khtn9-bai38-nucleic-acid-gene': {
      const template = randomDna(rng, 8);
      const expected = [...complementStrand(template)];
      return {
        lessonId, seed,
        promptVi: `Mạch DNA cho sẵn đọc 3′→5′: 3′-${template}-5′. Kéo thẻ base bổ sung (A=T, G≡C) vào từng vị trí để tạo mạch còn lại đọc 5′→3′.`,
        slotLabelsVi: [...template].map((b) => `Đối diện ${b}`),
        expected,
        tray: shuffled(rng, [...expected, ...BASES]),
        explainVi: `Mạch bổ sung đọc 5′→3′: 5′-${expected.join('')}-3′ — A liên kết T bằng 2 liên kết hydrogen, G liên kết C bằng 3.`,
      };
    }
    case 'khtn9-bai39-tai-ban-dna-phien-ma': {
      const template = randomDna(rng, 9);
      const mrna = transcribe(template);
      return {
        lessonId, seed,
        promptVi: `Mạch khuôn DNA đọc 3′→5′: 3′-${template}-5′. Kéo thẻ base vào để tạo mRNA đọc 5′→3′ (lưu ý U thay T). Tái bản DNA cũng theo nguyên tắc bổ sung này nhưng dùng T, mạch mới đọc 5′→3′.`,
        slotLabelsVi: [...template].map((b) => `Đối diện ${b}`),
        expected: [...mrna],
        tray: shuffled(rng, [...mrna, 'A', 'U', 'G', 'C', 'T']),
        explainVi: `mRNA đọc 5′→3′: 5′-${mrna}-3′. Mạch DNA mới khi tái bản đọc 5′→3′ sẽ là 5′-${complementStrand(template)}-3′ (có T, không có U).`,
      };
    }
    case 'khtn9-bai40-dich-ma': {
      const coding = randomCodingDna(rng, 5);
      const mrna = codingToMrna(coding);
      const protein = translate(mrna);
      const allAa = [...new Set(Object.values(CODON_TABLE))];
      return {
        lessonId, seed,
        promptVi: `mRNA: ${mrna.match(/.{3}/g)!.join(' ')}. Kéo thẻ axit amin theo từng codon (bảng mã chuẩn), gồm cả codon kết thúc.`,
        slotLabelsVi: mrna.match(/.{3}/g)!.map((c) => `Codon ${c}`),
        expected: protein,
        tray: shuffled(rng, [...protein, pickSeeded(rng, allAa), pickSeeded(rng, allAa)]),
        explainVi: `Chuỗi axit amin: ${protein.join(' – ')}. AUG mở đầu mã hóa Met.`,
      };
    }
    case 'khtn9-bai41-dot-bien-gene': {
      const coding = randomCodingDna(rng, 5);
      const kind = pickSeeded(rng, ['substitute', 'insert', 'delete'] as const);
      const pos = 3 + Math.floor(rng() * 6); // trong vùng mã hóa giữa
      const newBase = pickSeeded(rng, BASES.filter((b) => b !== coding[pos]));
      const r = applyMutation(coding, kind, pos, newBase);
      const kindVi = kind === 'substitute'
        ? `thay base ${coding[pos]} ở vị trí ${pos + 1} bằng ${newBase}`
        : kind === 'insert' ? `thêm base ${newBase} vào vị trí ${pos + 1}` : `mất base ${coding[pos]} ở vị trí ${pos + 1}`;
      return {
        lessonId, seed,
        promptVi: `Gene (mạch mã hóa): ${coding}. Đột biến: ${kindVi}. Kéo thẻ hậu quả đúng, suy từ chuỗi thật qua phiên mã + dịch mã.`,
        slotLabelsVi: ['Hậu quả'],
        expected: [r.effectVi],
        tray: shuffled(rng, [
          'Đột biến đồng nghĩa: axit amin không đổi',
          'Đột biến sai nghĩa: đổi một axit amin',
          'Đột biến vô nghĩa: xuất hiện codon kết thúc sớm, protein ngắn lại',
          'Đột biến dịch khung: toàn bộ axit amin sau vị trí đột biến thay đổi',
        ]),
        explainVi: `Chuỗi sau đột biến: ${r.mutatedCoding}. Protein gốc ${r.originalProtein.join('–')} → protein mới ${r.mutatedProtein.join('–')}.`,
      };
    }
    case 'khtn9-bai36-khai-quat-di-truyen': {
      const items = pickN(rng, HEREDITY_EXAMPLES, 3);
      return { lessonId, seed,
        promptVi: 'Phân loại hiện tượng: di truyền (truyền đạt tính trạng qua thế hệ) hay biến dị (khác biệt giữa cá thể/thế hệ). Kéo thẻ đúng vào từng tình huống.',
        slotLabelsVi: items.map((x) => x.scenarioVi), expected: items.map((x) => x.answerVi),
        tray: shuffled(rng, ['Di truyền', 'Biến dị', 'Biến dị (thường biến)', 'Di truyền']),
        explainVi: 'Di truyền giữ tính trạng qua thế hệ; biến dị tạo khác biệt — hai mặt cùng tồn tại, biến dị là nguyên liệu cho chọn lọc.' };
    }
    case 'khtn9-bai42-nhiem-sac-the': {
      const twoN = pickSeeded(rng, [4, 6, 8, 10]);
      const cs = chromosomeSet(twoN);
      return { lessonId, seed,
        promptVi: `Mô hình tế bào sinh dưỡng có bộ NST 2n = ${twoN}. Kéo thẻ: số cặp NST tương đồng, số NST trong giao tử (n), số NST trong tế bào sinh dưỡng.`,
        slotLabelsVi: ['Số cặp tương đồng', 'Giao tử (n)', 'Tế bào sinh dưỡng (2n)'],
        expected: [`${cs.pairs} cặp`, `${cs.gamete} NST`, `${twoN} NST`],
        tray: shuffled(rng, [`${cs.pairs} cặp`, `${cs.gamete} NST`, `${twoN} NST`, `${twoN} cặp`, `${twoN * 2} NST`]),
        explainVi: `2n = ${twoN} gồm ${cs.pairs} cặp tương đồng; giao tử giảm một nửa còn n = ${cs.gamete}. Số lượng NST đặc trưng cho loài, không suy mức tiến hóa từ số NST.` };
    }
    case 'khtn9-bai43-nguyen-phan-giam-phan': {
      const twoN = pickSeeded(rng, [4, 6, 8, 46]);
      const d = cellDivision(twoN);
      return { lessonId, seed,
        promptVi: `Tế bào mẹ 2n = ${twoN}. Kéo thẻ kết quả nguyên phân và giảm phân (số tế bào con, số NST mỗi tế bào con).`,
        slotLabelsVi: ['Nguyên phân: số tế bào con', 'Nguyên phân: NST mỗi tế bào', 'Giảm phân: số tế bào con', 'Giảm phân: NST mỗi tế bào'],
        expected: [`${d.mitosis.daughters} tế bào`, `${d.mitosis.chromosomesEach} NST`, `${d.meiosis.daughters} tế bào`, `${d.meiosis.chromosomesEach} NST`],
        tray: shuffled(rng, [`${d.mitosis.daughters} tế bào`, `${d.mitosis.chromosomesEach} NST`, `${d.meiosis.daughters} tế bào`, `${d.meiosis.chromosomesEach} NST`, `${twoN * 2} NST`]),
        explainVi: `Nguyên phân giữ nguyên 2n = ${twoN} cho sinh trưởng/tái sinh; giảm phân tạo giao tử n = ${twoN / 2}, thụ tinh khôi phục 2n. Trao đổi chéo + phân li độc lập trong giảm phân tạo biến dị tổ hợp.` };
    }
    case 'khtn9-bai46-dot-bien-nst': {
      const kind = pickSeeded(rng, ['Mất đoạn', 'Lặp đoạn', 'Đảo đoạn', 'Chuyển đoạn'] as const);
      const before = 'ABCDEF';
      const after = chromosomalMutation(before, kind);
      const twoN = pickSeeded(rng, [6, 8, 46]);
      const delta = pickSeeded(rng, [1, -1] as const);
      return { lessonId, seed,
        promptVi: `NST mẫu đoạn gene ${before}${kind === 'Chuyển đoạn' ? ' và NST không tương đồng GHIK trao đổi đoạn, thành' : ' biến thành'} ${after}. Kéo thẻ loại đột biến cấu trúc. Thêm: tế bào 2n = ${twoN} ${delta === 1 ? 'thêm' : 'mất'} 1 NST thì có bao nhiêu NST?`,
        slotLabelsVi: ['Loại đột biến cấu trúc', 'Số NST sau lệch bội'],
        expected: [kind, `${aneuploidy(twoN, delta)} NST`],
        tray: shuffled(rng, ['Mất đoạn', 'Lặp đoạn', 'Đảo đoạn', 'Chuyển đoạn', `${aneuploidy(twoN, delta)} NST`, `${twoN} NST`]),
        explainVi: `${before}${kind === 'Chuyển đoạn' ? ' + GHIK' : ''} → ${after} là ${kind.toLowerCase()}${kind === 'Chuyển đoạn' ? ' (trao đổi đoạn giữa hai NST không tương đồng)' : ''}. Lệch bội ${delta === 1 ? '2n+1' : '2n−1'} = ${aneuploidy(twoN, delta)} NST, khác đột biến cấu trúc (đổi sắp xếp đoạn, số NST có thể không đổi).` };
    }
    case 'khtn9-bai47-di-truyen-voi-con-nguoi': {
      const [p1, p2] = pickSeeded(rng, [['Aa', 'Aa'], ['Aa', 'aa']] as const);
      const risk = pedigreeRisk(p1, p2);
      return { lessonId, seed,
        promptVi: `Phả hệ mô hình (không phải người thật): bệnh do alen lặn a, bố mẹ ${p1} × ${p2} (A trội, không biểu hiện bệnh khi có A). Kéo thẻ xác suất mỗi con biểu hiện bệnh (aa) và kiểu gen con biểu hiện.`,
        slotLabelsVi: ['Xác suất con biểu hiện bệnh', 'Kiểu gen con biểu hiện'],
        expected: [`${risk.affectedPct}%`, 'aa'],
        tray: shuffled(rng, ['25%', '50%', '75%', 'aa', 'Aa', 'AA']),
        explainVi: `${p1} × ${p2} cho aa chiếm ${risk.affectedPct}% mỗi lần sinh (xác suất độc lập từng con). Đây là mô hình học tập, không chẩn đoán cá nhân thật; tư vấn di truyền cần chuyên gia y tế.` };
    }
    case 'khtn9-bai48-cong-nghe-di-truyen': {
      const items = pickN(rng, GENETIC_TECH, 3);
      return { lessonId, seed,
        promptVi: 'Ghép ứng dụng công nghệ di truyền với tình huống. Kéo thẻ đúng vào từng tình huống.',
        slotLabelsVi: items.map((x) => x.scenarioVi), expected: items.map((x) => x.answerVi),
        tray: shuffled(rng, GENETIC_TECH.map((x) => x.answerVi)),
        explainVi: 'Công nghệ di truyền ứng dụng gene/DNA vào y học, nông nghiệp, nhận dạng; cần đánh giá an toàn sinh học và đạo đức trước khi dùng.' };
    }
    case 'khtn9-bai49-tien-hoa-chon-loc': {
      const [aaDom, het, aaRec] = pickSeeded(rng, [[36, 48, 16], [25, 50, 25], [49, 42, 9]] as const);
      const { p, q } = alleleFrequency(aaDom, het, aaRec);
      const pNext = selectionNextP(p, 1, 0.8);
      return { lessonId, seed,
        promptVi: `Quần thể mô hình: ${aaDom} AA, ${het} Aa, ${aaRec} aa. Kéo thẻ tần số alen A (p) và xu hướng p khi chọn lọc ưu tiên alen A (độ thích nghi giả định wA=1, wa=0,8).`,
        slotLabelsVi: ['Tần số alen A (p)', 'Xu hướng p sau chọn lọc'],
        expected: [`p = ${p.toFixed(2)}`, 'p tăng'],
        tray: shuffled(rng, [`p = ${p.toFixed(2)}`, `p = ${q.toFixed(2)}`, 'p tăng', 'p giảm', 'p không đổi']),
        explainVi: `p = (2·${aaDom} + ${het})/(2·${aaDom + het + aaRec}) = ${p.toFixed(2)}, q = ${q.toFixed(2)}, p+q=1. Chọn lọc ưu tiên A làm p tăng qua thế hệ (mô hình p′ ≈ ${pNext.toFixed(2)}); cá thể không tự biến đổi trong đời — quần thể tiến hóa qua thay đổi tần số alen.` };
    }
    case 'khtn9-bai50-co-che-tien-hoa': {
      const items = pickN(rng, EVOLUTION_MECHANISMS, 3);
      return { lessonId, seed,
        promptVi: 'Ghép cơ chế tiến hóa với tình huống. Kéo thẻ đúng vào từng tình huống.',
        slotLabelsVi: items.map((x) => x.scenarioVi), expected: items.map((x) => x.answerVi),
        tray: shuffled(rng, EVOLUTION_MECHANISMS.map((x) => x.answerVi)),
        explainVi: 'Tiến hóa là thay đổi tần số alen của quần thể qua thế hệ (p+q=1): đột biến tạo alen mới, dòng gene/phiêu bạt/chọn lọc/cách li làm tần số thay đổi. Không phải cá thể tự biến thành loài khác trong một đời.' };
    }
    default:
      throw new Error(`genetics-lesson:${lessonId}`);
  }
}
/** Chấm từ lõi: đúng từng ô (Bài 45 chấp nhận đảo thứ tự 2 giao tử). */
export function evaluateGeneticsTask(task: CardTask, answers: (string | null)[]): { passed: boolean; correct: number; total: number } {
  let correct = 0;
  if (task.lessonId === 'khtn9-bai45-di-truyen-lien-ket') {
    const got = answers.filter(Boolean) as string[];
    correct = task.expected.filter((e) => got.includes(e)).length;
    if (got.length !== task.expected.length) correct = Math.min(correct, task.expected.length - 1);
  } else {
    correct = task.expected.filter((e, i) => answers[i] === e).length;
  }
  return { passed: correct === task.expected.length, correct, total: task.expected.length };
}
export const GENETICS_LESSON_IDS = [
  'khtn9-bai37-quy-luat-mendel', 'khtn9-bai44-nst-gioi-tinh',
  'khtn9-bai45-di-truyen-lien-ket', 'khtn9-bai38-nucleic-acid-gene',
  'khtn9-bai39-tai-ban-dna-phien-ma', 'khtn9-bai40-dich-ma',
  'khtn9-bai41-dot-bien-gene',
  'khtn9-bai36-khai-quat-di-truyen', 'khtn9-bai42-nhiem-sac-the',
  'khtn9-bai43-nguyen-phan-giam-phan', 'khtn9-bai46-dot-bien-nst',
  'khtn9-bai47-di-truyen-voi-con-nguoi', 'khtn9-bai48-cong-nghe-di-truyen',
  'khtn9-bai49-tien-hoa-chon-loc', 'khtn9-bai50-co-che-tien-hoa',
] as const;
