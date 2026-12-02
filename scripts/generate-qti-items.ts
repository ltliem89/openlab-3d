/**
 * OPENLAB 3D — Vòng 7 (D): sinh ngân hàng item QTI 2.1 từ các ngộ nhận Socrates.
 *
 * Nguồn dữ liệu DUY NHẤT: SOCRATIC_MISCONCEPTIONS_PRESET trong
 * src/domain/cognitiveTopology.ts (chỉ đọc, không sửa). Script không tự bịa
 * thêm item nào.
 *
 * LƯU Ý QUAN TRỌNG — triggerCondition KHÔNG có tương đương trong QTI:
 * - QTI assessmentItem chỉ mô tả câu hỏi + đáp án + phản hồi; nó không có
 *   khái niệm "điều kiện kích hoạt khi học sinh mắc lỗi trong mô phỏng".
 * - Vì vậy triggerCondition (ammeter_parallel, voltmeter_series, ...) được
 *   GIỮ LẠI TRONG APP (mạng tri thức nhận thức kích hoạt câu hỏi Socrates
 *   khi phát hiện thao tác sai) và CHỈ GHI CHÚ lại trong XML dưới dạng
 *   <!-- ... --> để người nhập ngân hàng biết item này thuộc tình huống nào.
 * - File xuất ra là NGÂN HÀNG ITEM (item bank), không phải bài kiểm tra hoàn
 *   chỉnh: mỗi misconception → 1 file assessmentItem độc lập.
 *
 * Map 1 misconception → 1 assessmentItem:
 * - identifier = misconception.id; title = hazardTitleVi.
 * - responseDeclaration RESPONSE (single, identifier) với correctResponse =
 *   id của option có isCorrectUnderstanding = true.
 * - outcomeDeclaration SCORE (single, float, mặc định 0) và FEEDBACK
 *   (single, identifier) để điều khiển modalFeedback theo từng option.
 * - itemBody: socraticQuestionVi + choiceInteraction (shuffle, 1 lựa chọn).
 * - modalFeedback theo từng option: socraticFeedbackVi + correctiveActionVi;
 *   option đúng cộng thêm scientificInsightVi.
 * - responseProcessing tự viết (không dùng template match_correct) để vừa
 *   chấm SCORE 0/1 vừa đặt FEEDBACK = option học sinh đã chọn, nhờ đó
 *   modalFeedback của đúng option đó hiện ra.
 *
 * Chạy:  npx tsx scripts/generate-qti-items.ts
 * Xuất:  scripts/output/qti/<MISCONCEPTION_...>.xml (1 file / 1 item).
 *
 * Vòng 10 (1) bổ sung misconception thứ 7 (MISCONCEPTION_BALANCE_NO_TARE)
 * nên preset hiện có 8 misconception — script sinh đúng 8 item.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOCRATIC_MISCONCEPTIONS_PRESET } from '../src/domain/cognitiveTopology';

const OUTPUT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'output', 'qti');

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildAssessmentItemXml(m: (typeof SOCRATIC_MISCONCEPTIONS_PRESET)[number]): string {
  const correct = m.options.find((o) => o.isCorrectUnderstanding);
  if (!correct) {
    throw new Error(`Misconception ${m.id} không có option đúng (isCorrectUnderstanding).`);
  }
  const choices = m.options
    .map(
      (o) =>
        `      <simpleChoice identifier="${escapeXml(o.id)}">${escapeXml(o.answerTextVi)}</simpleChoice>`,
    )
    .join('\n');
  const feedbacks = m.options
    .map((o) => {
      const parts = [o.socraticFeedbackVi, o.correctiveActionVi];
      if (o.isCorrectUnderstanding) parts.push(m.scientificInsightVi);
      return `  <modalFeedback outcomeIdentifier="FEEDBACK" identifier="${escapeXml(o.id)}" showHide="show">\n    <p>${escapeXml(parts.join(' '))}</p>\n  </modalFeedback>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- QTI 2.1 assessmentItem — sinh từ SOCRATIC_MISCONCEPTIONS_PRESET (${m.id}).
     triggerCondition trong app: "${m.triggerCondition}" — KHÔNG có tương đương
     trong QTI; điều kiện kích hoạt giữ lại trong app, file này chỉ là ngân hàng item. -->
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p1"
                xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqti_v2p1 http://www.imsglobal.org/xsd/imsqti_v2p1.xsd"
                identifier="${escapeXml(m.id)}"
                title="${escapeXml(m.hazardTitleVi)}"
                adaptive="false" timeDependent="false">
  <responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier">
    <correctResponse>
      <value>${escapeXml(correct.id)}</value>
    </correctResponse>
  </responseDeclaration>
  <outcomeDeclaration identifier="SCORE" cardinality="single" baseType="float">
    <defaultValue>
      <value>0</value>
    </defaultValue>
  </outcomeDeclaration>
  <outcomeDeclaration identifier="FEEDBACK" cardinality="single" baseType="identifier" />
  <itemBody>
    <p>${escapeXml(m.socraticQuestionVi)}</p>
    <choiceInteraction responseIdentifier="RESPONSE" shuffle="true" maxChoices="1">
      <prompt>Chọn một đáp án:</prompt>
${choices}
    </choiceInteraction>
  </itemBody>
  <responseProcessing>
    <responseCondition>
      <responseIf>
        <match>
          <variable identifier="RESPONSE" />
          <correct identifier="RESPONSE" />
        </match>
        <setOutcomeValue identifier="SCORE">
          <baseValue baseType="float">1</baseValue>
        </setOutcomeValue>
      </responseIf>
      <responseElse>
        <setOutcomeValue identifier="SCORE">
          <baseValue baseType="float">0</baseValue>
        </setOutcomeValue>
      </responseElse>
    </responseCondition>
    <setOutcomeValue identifier="FEEDBACK">
      <variable identifier="RESPONSE" />
    </setOutcomeValue>
  </responseProcessing>
${feedbacks}
</assessmentItem>
`;
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const written: string[] = [];
  for (const m of SOCRATIC_MISCONCEPTIONS_PRESET) {
    const xml = buildAssessmentItemXml(m);
    const file = join(OUTPUT_DIR, `${m.id}.xml`);
    writeFileSync(file, xml, 'utf8');
    written.push(file);
  }
  console.log(`[generate-qti-items] Đã sinh ${written.length} item QTI 2.1 vào ${OUTPUT_DIR}`);
  for (const f of written) console.log(`  - ${f}`);
  if (written.length !== SOCRATIC_MISCONCEPTIONS_PRESET.length) {
    throw new Error('Số file sinh ra khác số misconception trong preset.');
  }
}

main();
