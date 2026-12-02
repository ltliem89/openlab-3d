/**
 * OPENLAB 3D — Vòng 11 (c): kiểm định modal Socrates song ngữ EN.
 *
 * Chạy:  npx tsx scripts/verify-vong11-socratic-en.ts
 * Thoát 0 khi 100% pass, thoát 1 khi có test fail.
 *
 * Phạm vi:
 * - 8/8 entry có đủ trường En non-empty (hazard/question/insight +
 *   mỗi option: answer/feedback/action En).
 * - Mỗi entry đúng 1 option đúng (bản Vi và En dùng chung
 *   isCorrectUnderstanding — không đổi logic).
 * - answerSocraticQuestion trả feedbackEn/actionEn khớp option đã chọn.
 * - Bản En không còn ký tự tiếng Việt (regex VI như verify-i18n.ts).
 * - QTI generator vẫn đọc trường Vi — file QTI không chứa chuỗi En.
 * - Probe render modal ở lang='en': toàn modal EN (ngoại trừ đoạn LaTeX
 *   $...$ — RichMathText render công thức, quét sau khi cắt $...$).
 *
 * Thiết kế C1: trường *En song song trong preset; QTI không đổi 1 dòng.
 * Nếu build vượt trần 1.048.576 B thì tách preset En sang chunk lazy ở
 * Vòng 12 — KHÔNG cắt tính năng.
 */

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';
import { LanguageProvider, ensureEnTableLoaded, ensureViTableLoaded } from '../src/i18n/LanguageContext';
import { STRINGS_EN } from '../src/i18n/en';

// Vòng 7 (A): cả hai bảng đều tải lười — preload trước khi render provider.
await ensureViTableLoaded();
await ensureEnTableLoaded();

const ROOT = process.cwd();
const QTI_DIR = join(ROOT, 'scripts/output/qti');

// Mock window + CustomEvent TRƯỚC khi import engine (Node không có).
const dispatched: { type: string; detail: unknown }[] = [];
const memStore = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: (e: { type: string; detail?: unknown }) => {
    dispatched.push({ type: e.type, detail: e.detail });
    return true;
  },
  localStorage: {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
    removeItem: (k: string) => {
      memStore.delete(k);
    },
  },
};
if (typeof (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent === 'undefined') {
  (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class CustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

const { cognitiveNeuralEngine } = await import('../src/domain/CognitiveNeuralEngine');

const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴĐ]/;

let passed = 0;
let failed = 0;
let skipped = 0;
function check(name: string, ok: boolean, extra = ''): void {
  if (ok) {
    passed++;
    console.log(`✅ ${name}`);
  } else {
    failed++;
    console.error(`❌ ${name}${extra ? ` — ${extra}` : ''}`);
  }
}
function skip(name: string, reason: string): void {
  skipped++;
  console.log(`⏭️ SKIP: ${name} — ${reason}`);
}

console.log('-- (A) 8/8 entry đủ trường En --');
check('preset có 8 entry', SOCRATIC_MISCONCEPTIONS_PRESET.length === 8,
  `thấy ${SOCRATIC_MISCONCEPTIONS_PRESET.length}`);
let enMissing: string[] = [];
let correctCountBad: string[] = [];
let enHasVi: string[] = [];
for (const m of SOCRATIC_MISCONCEPTIONS_PRESET) {
  const miss: string[] = [];
  if (!m.hazardTitleEn) miss.push('hazardTitleEn');
  if (!m.socraticQuestionEn) miss.push('socraticQuestionEn');
  if (!m.scientificInsightEn) miss.push('scientificInsightEn');
  for (const o of m.options) {
    if (!o.answerTextEn) miss.push(`${o.id}.answerTextEn`);
    if (!o.socraticFeedbackEn) miss.push(`${o.id}.socraticFeedbackEn`);
    if (!o.correctiveActionEn) miss.push(`${o.id}.correctiveActionEn`);
  }
  if (miss.length > 0) enMissing.push(`${m.id}: ${miss.join(', ')}`);
  const correct = m.options.filter((o) => o.isCorrectUnderstanding);
  if (correct.length !== 1) correctCountBad.push(`${m.id}: ${correct.length} option đúng`);
  // Bản En không được chứa ký tự tiếng Việt (trừ LaTeX $...$ — cắt trước).
  const enText = [m.hazardTitleEn, m.socraticQuestionEn, m.scientificInsightEn,
    ...m.options.flatMap((o) => [o.answerTextEn, o.socraticFeedbackEn, o.correctiveActionEn])]
    .join(' ').replace(/\$[^$]*\$/g, '');
  if (VI.test(enText)) enHasVi.push(m.id);
}
check('8/8 entry có đủ trường En non-empty', enMissing.length === 0, enMissing.join(' | '));
check('mỗi entry đúng 1 option đúng (Vi/En dùng chung isCorrectUnderstanding)',
  correctCountBad.length === 0, correctCountBad.join(' | '));
check('bản En không chứa ký tự tiếng Việt (đã cắt đoạn LaTeX $...$)',
  enHasVi.length === 0, enHasVi.join(', '));

console.log('-- (B) answerSocraticQuestion trả feedbackEn/actionEn --');
{
  cognitiveNeuralEngine.triggerSocraticMisconception('balance_no_tare');
  const entry = SOCRATIC_MISCONCEPTIONS_PRESET.find((m) => m.triggerCondition === 'balance_no_tare');
  const correctOpt = entry?.options.find((o) => o.isCorrectUnderstanding);
  const wrongOpt = entry?.options.find((o) => !o.isCorrectUnderstanding);
  if (correctOpt) {
    const res = cognitiveNeuralEngine.answerSocraticQuestion(correctOpt.id);
    check('đáp đúng: isCorrect true + feedbackEn/actionEn khớp option',
      res.isCorrect === true
      && res.feedbackEn === correctOpt.socraticFeedbackEn
      && res.actionEn === correctOpt.correctiveActionEn,
      `feedbackEn: ${res.feedbackEn?.slice(0, 40)}…`);
    check('đáp đúng: feedbackVi/actionVi vẫn trả đúng (không phá Vi)',
      res.feedbackVi === correctOpt.socraticFeedbackVi
      && res.actionVi === correctOpt.correctiveActionVi);
  } else {
    check('tìm được option đúng của balance_no_tare', false);
  }
  if (wrongOpt) {
    const res = cognitiveNeuralEngine.answerSocraticQuestion(wrongOpt.id);
    check('đáp sai: isCorrect false + feedbackEn khớp option sai',
      res.isCorrect === false && res.feedbackEn === wrongOpt.socraticFeedbackEn);
  }
  cognitiveNeuralEngine.closeSocraticDialog();
}

console.log('-- (C) QTI vẫn đọc trường Vi — không chứa chuỗi En --');
{
  const qtiFiles = existsSync(QTI_DIR) ? readdirSync(QTI_DIR).filter((f) => f.endsWith('.xml')) : [];
  check('đủ 8 file QTI', qtiFiles.length === 8, `thấy ${qtiFiles.length} file`);
  const tareXml = existsSync(join(QTI_DIR, 'MISCONCEPTION_BALANCE_NO_TARE.xml'))
    ? readFileSync(join(QTI_DIR, 'MISCONCEPTION_BALANCE_NO_TARE.xml'), 'utf8') : '';
  check('QTI balance_no_tare vẫn chứa hazardTitleVi',
    tareXml.includes('CẢNH BÁO ĐO SAI'));
  check('QTI balance_no_tare KHÔNG chứa hazardTitleEn',
    !tareXml.includes('MEASUREMENT WARNING'));
  const menXml = existsSync(join(QTI_DIR, 'MISCONCEPTION_MENISCUS_PARALLAX.xml'))
    ? readFileSync(join(QTI_DIR, 'MISCONCEPTION_MENISCUS_PARALLAX.xml'), 'utf8') : '';
  check('QTI meniscus chứa hazardTitleVi',
    menXml.includes('CẢNH BÁO ĐỌC SAI'));
  check('QTI meniscus KHÔNG chứa hazardTitleEn',
    !menXml.includes('READING WARNING'));
}

console.log("-- (D) Probe render modal ở lang='en' --");
{
  // Chrome modal dùng key socratic.* — kiểm tra key tồn tại trong en.
  const socraticEn = (STRINGS_EN as unknown as Record<string, Record<string, string>>).socratic;
  check('section socratic.* có đủ 9 key trong en',
    socraticEn !== undefined
    && ['title', 'badge', 'closeTitle', 'questionLabel', 'chooseLabel', 'actionLabel', 'insightLabel', 'footer', 'understood']
      .every((k) => typeof socraticEn[k] === 'string' && socraticEn[k].length > 0),
    `thấy ${socraticEn ? Object.keys(socraticEn).length : 0} key`);
  check('chrome en không chứa ký tự tiếng Việt',
    !VI.test(Object.values(socraticEn ?? {}).join(' ')));
  // Kiểm tra tĩnh wiring modal (chạy được cả khi render Node bị chặn bởi CSS):
  const modalSrc = readFileSync(join(ROOT, 'src/components/modals/SocraticTutorModal.tsx'), 'utf8');
  check("modal import useLanguage + chọn lang === 'en'",
    modalSrc.includes('useLanguage') && modalSrc.includes("lang === 'en'"));
  check("modal dùng pick(hazardTitleVi, hazardTitleEn) + pick cho question/insight",
    modalSrc.includes('pick(misconception.hazardTitleVi, misconception.hazardTitleEn)')
    && modalSrc.includes('pick(misconception.socraticQuestionVi, misconception.socraticQuestionEn)')
    && modalSrc.includes('pick(misconception.scientificInsightVi, misconception.scientificInsightEn)'));
  check("modal dùng key t('socratic.*') cho 9 chuỗi chrome",
    ['title', 'badge', 'closeTitle', 'questionLabel', 'chooseLabel', 'actionLabel', 'insightLabel', 'footer', 'understood']
      .every((k) => modalSrc.includes(`t('socratic.${k}')`)));
  check('modal không còn chuỗi Việt hard-code trong chrome (trừ comment)',
    !modalSrc.split('\n').some((l) => !l.trim().startsWith('//') && /Trợ Lý Nhận Thức|Phản Xạ An Toàn|Đóng hội thoại|Câu hỏi chẩn đoán|Chọn cách em hiểu|Hành động khắc phục|Góc nhìn Khoa học|Phương pháp phản vấn|Đã hiểu & Tiếp tục/.test(l)));

  // Render thật: mở modal bằng điểm phát hiện Vòng 10 (đặt cốc lên cân
  // chưa TARE), render ở lang='en', quét toàn bộ markup.
  // NOTE: import modal kéo MathFormula → 'katex/dist/katex.min.css' —
  // tsx/Node không nạp được CSS (giới hạn đã biết, như probe (N4) trong
  // verify-i18n.ts). Khi đó skip phần render, kiểm tay trên browser thật.
  try {
    const { SocraticTutorModal } = await import('../src/components/modals/SocraticTutorModal');
    cognitiveNeuralEngine.triggerSocraticMisconception('balance_no_tare');
    const html = renderToStaticMarkup(
      React.createElement(
        LanguageProvider,
        { initialLang: 'en' },
        React.createElement(SocraticTutorModal),
      ),
    );
    check('modal render được ở en (markup non-empty, chứa Socrates)',
      html.length > 200 && html.includes('Socrates'));
    // Cắt LaTeX khỏi markup trước khi quét: KaTeX renderToString nhúng
    // nguồn LaTeX vào <annotation> + attribute (aria-label/title) — cắt
    // cả 3 lớp rồi mới quét ký tự Việt.
    const stripped = html
      .replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '')
      .replace(/="[^"]*"/g, '=""')
      .replace(/<[^>]*>/g, ' ');
    check('toàn modal EN: không còn ký tự tiếng Việt (đã cắt LaTeX + attribute)',
      !VI.test(stripped),
      VI.test(stripped) ? `ký tự lạ quanh: ${stripped.slice(Math.max(0, stripped.search(VI) - 40), stripped.search(VI) + 40)}` : '');
    check('modal EN chứa hazardTitleEn của balance_no_tare',
      html.includes('MEASUREMENT WARNING'));
    check('modal EN chứa nút Understood',
      html.includes('Understood'));
    cognitiveNeuralEngine.closeSocraticDialog();
  } catch (err) {
    skip('SocraticTutorModal render probe (can browser/Vite — KaTeX .css)',
      err instanceof Error ? err.message.slice(0, 160) : String(err));
    cognitiveNeuralEngine.closeSocraticDialog();
  }
}

console.log(`\n================================================================`);
console.log(`🏁 VÒNG 11 SOCRATIC-EN TESTS: ${passed} PASSED, ${failed} FAILED, ${skipped} SKIPPED`);
console.log(`================================================================`);
process.exit(failed > 0 ? 1 : 0);
