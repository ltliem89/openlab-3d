/**
 * Bài 51 KHTN 9 — lõi dòng thời gian sự sống một nguồn (27/12/2026).
 * Bảng mốc duy nhất: thanh thời gian, thẻ, chấm điểm đều đọc bảng này.
 * Mốc CHƯA KIỂM CHỨNG chỉ thẻ khám phá, không chấm cứng. Hình trên
 * thẻ là hình minh họa, không phải ảnh thật. Neo KNTT CHƯA KIỂM CHỨNG.
 * DNA/kính hiển vi KHÔNG thuộc bố trí Bài 51 (quyết kiểm định đợt 8).
 */
export interface TimelineEvent {
  id: string;
  nameVi: string;
  /** Tuổi năm trước hiện tại (giá trị dùng trong bài). */
  ageYears: number;
  ageLabelVi: string;
  evidenceVi: string;
  sourceVi: string;
  /** true = nguồn chắc, được chấm; false = CHƯA KIỂM CHỨNG/tranh luận. */
  scored: boolean;
}
export const TIMELINE_EVENTS: TimelineEvent[] = [
  { id: 'earth', nameVi: 'Trái Đất hình thành', ageYears: 4.54e9, ageLabelVi: 'khoảng 4,54 tỉ năm trước', evidenceVi: 'Định tuổi phóng xạ thiên thạch; không phải tuổi một tảng đá Trái Đất đơn lẻ.', sourceVi: 'USGS, “Age of the Earth” (cập nhật 2007)', scored: true },
  { id: 'early-life', nameVi: 'Bằng chứng sự sống sớm (stromatolite)', ageYears: 3.5e9, ageLabelVi: 'khoảng 3,5 tỉ năm trước', evidenceVi: 'Stromatolite Warrawoona ~3,43–3,5 tỉ năm. Dấu vết hóa học ~3,8 tỉ năm còn tranh luận.', sourceVi: 'Britannica, “Precambrian life” (truy cập 27/12/2026)', scored: true },
  { id: 'goe', nameVi: 'O₂ tích lũy trong khí quyển (GOE)', ageYears: 2.4e9, ageLabelVi: 'khoảng 2,4 tỉ năm trước (quá trình ~2,4–2,1 tỉ năm)', evidenceVi: 'Quang hợp thải O₂ của vi khuẩn lam xuất hiện trước; O₂ tích lũy chậm vì bị chất khử hấp thụ.', sourceVi: 'American Society for Microbiology, 2022', scored: true },
  { id: 'eukaryote', nameVi: 'Sinh vật nhân thực sớm', ageYears: 1.95e9, ageLabelVi: 'khoảng 1,8–2,1 tỉ năm trước — CHƯA KIỂM CHỨNG nguồn gốc', evidenceVi: 'Chỉ thẻ khám phá, không chấm điểm cứng.', sourceVi: 'CHƯA KIỂM CHỨNG (tổng hợp thứ cấp)', scored: false },
  { id: 'cambrian', nameVi: 'Bùng nổ Cambri / bắt đầu liên đại Hiển sinh', ageYears: 538.8e6, ageLabelVi: '538,8 ± 0,6 triệu năm trước', evidenceVi: 'Đa dạng hóa nhanh theo thang địa chất, không phải một thế hệ.', sourceVi: 'ICS, International Chronostratigraphic Chart v2024/12', scored: true },
  { id: 'permian-end', nameVi: 'Tuyệt chủng cuối Permi', ageYears: 251.902e6, ageLabelVi: '251,902 ± 0,024 triệu năm trước', evidenceVi: 'Ranh giới Cổ sinh–Trung sinh; không gán % loài tuyệt chủng khi chưa có nguồn riêng.', sourceVi: 'ICS Chart v2024/12', scored: true },
  { id: 'dinosaur-origin', nameVi: 'Khủng long xuất hiện', ageYears: 235e6, ageLabelVi: 'khoảng 240–230 triệu năm trước — CHƯA KIỂM CHỨNG nguồn gốc', evidenceVi: 'Phân biệt với đại Trung sinh bắt đầu 251,9 triệu năm. Chỉ thẻ khám phá.', sourceVi: 'CHƯA KIỂM CHỨNG', scored: false },
  { id: 'kpg', nameVi: 'Tuyệt chủng cuối Kỉ Phấn trắng', ageYears: 66e6, ageLabelVi: '66,00 triệu năm trước', evidenceVi: 'Khủng long không phải chim tuyệt chủng; chim là khủng long còn sống.', sourceVi: 'ICS Chart v2024/12', scored: true },
  { id: 'homo-sapiens', nameVi: 'Hóa thạch Homo sapiens sớm nhất định tuổi chắc chắn (Jebel Irhoud)', ageYears: 300e3, ageLabelVi: 'khoảng 300 000 năm trước', evidenceVi: 'Hóa thạch sớm nhất biết được, không khẳng định loài ra đời đúng năm đó tại đó.', sourceVi: 'Hublin và cộng sự, Nature 2017', scored: true },
];
export const EARTH_AGE_YEARS = 4.54e9;
/** Vị trí 0..1 trên thanh tuyến tính (0 = Trái Đất hình thành, 1 = nay). */
export function timelineFraction(ageYears: number): number {
  return Math.min(1, Math.max(0, 1 - ageYears / EARTH_AGE_YEARS));
}
/** Khoảng cách tới đầu hiện tại trên thanh 1,00 m, mm (kiểm tay đặc tả). */
export function distanceFromPresentMm(ageYears: number, barLengthM = 1): number {
  return (ageYears / EARTH_AGE_YEARS) * barLengthM * 1000;
}
/** Chế độ phóng đại đoạn cuối: chỉ hiện tuổi ≤ windowYears, ghi hệ số. */
export function zoomFraction(ageYears: number, windowYears = 600e6): number {
  return Math.min(1, Math.max(0, 1 - ageYears / windowYears));
}
export const ZOOM_FACTOR = EARTH_AGE_YEARS / 600e6;

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export interface TimelineTask { /** id mốc theo thứ tự đúng (cũ → mới), chỉ mốc scored. */ expectedIds: string[]; trayIds: string[] }
export function buildTimelineTask(seed: number): TimelineTask {
  const scored = TIMELINE_EVENTS.filter((e) => e.scored).sort((a, b) => b.ageYears - a.ageYears);
  const r = rng(seed);
  const tray = scored.map((e) => e.id);
  for (let i = tray.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tray[i], tray[j]] = [tray[j], tray[i]]; }
  if (tray.every((id, i) => id === scored[i].id)) [tray[0], tray[1]] = [tray[1], tray[0]];
  return { expectedIds: scored.map((e) => e.id), trayIds: tray };
}
export function evaluateTimelineTask(task: TimelineTask, answers: (string | null)[]): { passed: boolean; correct: number; total: number } {
  const correct = task.expectedIds.filter((id, i) => answers[i] === id).length;
  return { passed: correct === task.expectedIds.length, correct, total: task.expectedIds.length };
}
export function eventById(id: string): TimelineEvent {
  return TIMELINE_EVENTS.find((e) => e.id === id) ?? TIMELINE_EVENTS[0];
}
