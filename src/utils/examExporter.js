import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

/**
 * Parse structured <EXAM_JSON>...</EXAM_JSON> or raw JSON from AI reply.
 * Returns normalized exam object or null if no JSON exam is present.
 */
export function parseExamPayload(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;

  let jsonStr = '';
  const tagMatch = rawText.match(/<EXAM_JSON>\s*([\s\S]*?)\s*<\/EXAM_JSON>/i);
  if (tagMatch) {
    jsonStr = tagMatch[1].trim();
  } else {
    const fenceMatch = rawText.match(/```json\s*([\s\S]*?)\s*```/i);
    if (fenceMatch) jsonStr = fenceMatch[1].trim();
  }

  if (!jsonStr) return null;

  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return null;

    const sections = Array.isArray(parsed.sections)
      ? parsed.sections.map((sec, sIdx) => ({
          heading: String(sec?.heading || `PHẦN ${sIdx + 1}`),
          instructions: sec?.instructions ? String(sec.instructions) : '',
          questions: Array.isArray(sec?.questions)
            ? sec.questions.map((q, qIdx) => ({
                number: String(q?.number || `Câu ${qIdx + 1}`),
                prompt: String(q?.prompt || ''),
                points: q?.points ? String(q.points) : '',
                options: Array.isArray(q?.options) ? q.options.map((o) => String(o)) : [],
                workspaceLines: Number(q?.workspaceLines || 0),
                answer: q?.answer ? String(q.answer) : '',
                explanation: q?.explanation ? String(q.explanation) : '',
              }))
            : [],
        }))
      : [];

    if (sections.length === 0) return null;

    return {
      schoolLine: String(parsed.schoolLine || 'TRƯỜNG TIỂU HỌC ........................'),
      examHeader: String(parsed.examHeader || 'ĐỀ KIỂM TRA ĐỊNH KỲ'),
      subject: String(parsed.subject || 'Môn: Toán'),
      grade: String(parsed.grade || ''),
      duration: String(parsed.duration || 'Thời gian làm bài: 40 phút'),
      note: parsed.note ? String(parsed.note) : '',
      sections,
    };
  } catch {
    return null;
  }
}

/**
 * Fallback converter when user wants to export any plain AI response into Word/PDF.
 */
export function buildFallbackExamFromText(text, fallbackTitle = 'TÀI LIỆU & ĐỀ BÀI') {
  const clean = String(text || '')
    .replace(/<EXAM_JSON>[\s\S]*?<\/EXAM_JSON>/gi, '')
    .trim();
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    schoolLine: 'TRƯỜNG ........................',
    examHeader: fallbackTitle.toUpperCase(),
    subject: 'Môn: Toán / Tổng hợp',
    grade: '',
    duration: 'Thời gian làm bài: ...... phút',
    note: '',
    sections: [
      {
        heading: 'NỘI DUNG ĐỀ BÀI',
        instructions: '',
        questions: lines.map((line, i) => ({
          number: line.match(/^(Câu|Bài)\s+\d+/i) ? '' : `${i + 1}.`,
          prompt: line.replace(/\*\*/g, ''),
          points: '',
          options: [],
          workspaceLines: 0,
          answer: '',
          explanation: '',
        })),
      },
    ],
  };
}

/**
 * Format exam object into clean readable Vietnamese markdown for the chat bubble.
 */
export function formatExamForChatDisplay(exam) {
  if (!exam) return '';
  const parts = [];
  parts.push(`**${exam.examHeader}**`);
  parts.push(`${exam.subject}${exam.grade ? ` • ${exam.grade}` : ''} • ${exam.duration}`);

  for (const sec of exam.sections) {
    parts.push(`\n**${sec.heading}**${sec.instructions ? ` (${sec.instructions})` : ''}`);
    for (const q of sec.questions) {
      const prefix = q.number ? `**${q.number}** ` : '';
      const pts = q.points ? ` _(${q.points})_` : '';
      parts.push(`${prefix}${q.prompt}${pts}`);
      if (q.options?.length) {
        parts.push(q.options.join('   '));
      }
    }
  }

  const answers = [];
  for (const sec of exam.sections) {
    for (const q of sec.questions) {
      if (q.answer || q.explanation) {
        answers.push(`• **${q.number || 'Đáp án'}**: ${q.answer}${q.explanation ? ` — ${q.explanation}` : ''}`);
      }
    }
  }
  if (answers.length) {
    parts.push('\n**ĐÁP ÁN & HƯỚNG DẪN CHẤM**');
    parts.push(...answers);
  }
  return parts.join('\n');
}

function makeFileSlug(exam) {
  const base = `${exam?.examHeader || 'De_Kiem_Tra'}_${exam?.subject || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return base || 'De_Kiem_Tra';
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Export structured exam to a genuine MS Word (.docx) file in Vietnamese A4 exam format.
 */
export async function exportExamToDocx(examInput, { includeAnswers = true } = {}) {
  const exam =
    typeof examInput === 'string'
      ? parseExamPayload(examInput) || buildFallbackExamFromText(examInput)
      : examInput;

  const font = 'Times New Roman';
  const bodySize = 26; // 13pt (half-points)
  const smallSize = 22; // 11pt

  const noBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  };
  const thinBorder = {
    top: { style: BorderStyle.SINGLE, size: 6, color: '333333' },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: '333333' },
    left: { style: BorderStyle.SINGLE, size: 6, color: '333333' },
    right: { style: BorderStyle.SINGLE, size: 6, color: '333333' },
  };

  const children = [];

  // Header Table (School | Exam Title)
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 44, type: WidthType.PERCENTAGE },
              borders: noBorder,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: exam.schoolLine.toUpperCase(), font, size: smallSize, bold: true })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: '──────────', font, size: smallSize })],
                }),
              ],
            }),
            new TableCell({
              width: { size: 56, type: WidthType.PERCENTAGE },
              borders: noBorder,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: exam.examHeader.toUpperCase(), font, size: 28, bold: true })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: `${exam.subject}${exam.grade ? ` - ${exam.grade}` : ''}`,
                      font,
                      size: bodySize,
                      bold: true,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: exam.duration, font, size: smallSize, italics: true })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // Student info + Score box
  children.push(
    new Paragraph({ text: '', spacing: { after: 100 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 75, type: WidthType.PERCENTAGE },
              borders: thinBorder,
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: 'Họ và tên: ...............................................................   Lớp: ............',
                      font,
                      size: bodySize,
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 80 },
                  children: [
                    new TextRun({
                      text: 'Lời phê của thầy (cô): ....................................................................',
                      font,
                      size: smallSize,
                      italics: true,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              borders: thinBorder,
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: 'ĐIỂM', font, size: smallSize, bold: true })],
                }),
                new Paragraph({ text: '', spacing: { before: 220 } }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  if (exam.note) {
    children.push(
      new Paragraph({
        spacing: { before: 120 },
        children: [new TextRun({ text: exam.note, font, size: smallSize, italics: true })],
      })
    );
  }

  // Sections & Questions
  for (const sec of exam.sections) {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 80 },
        children: [
          new TextRun({ text: sec.heading.toUpperCase(), font, size: bodySize, bold: true }),
          ...(sec.instructions
            ? [new TextRun({ text: ` (${sec.instructions})`, font, size: smallSize, italics: true })]
            : []),
        ],
      })
    );

    for (const q of sec.questions) {
      const runs = [];
      if (q.number) {
        runs.push(new TextRun({ text: `${q.number}${q.number.endsWith('.') || q.number.endsWith(':') ? ' ' : '. '}`, font, size: bodySize, bold: true }));
      }
      runs.push(new TextRun({ text: q.prompt, font, size: bodySize }));
      if (q.points) {
        runs.push(new TextRun({ text: ` (${q.points})`, font, size: smallSize, italics: true }));
      }

      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          children: runs,
        })
      );

      if (q.options && q.options.length > 0) {
        const inlineOpts = q.options.every((o) => o.length <= 26);
        if (inlineOpts && q.options.length <= 4) {
          children.push(
            new Paragraph({
              indent: { left: 360 },
              spacing: { after: 60 },
              children: [new TextRun({ text: q.options.join('        '), font, size: bodySize })],
            })
          );
        } else {
          for (const opt of q.options) {
            children.push(
              new Paragraph({
                indent: { left: 360 },
                spacing: { after: 30 },
                children: [new TextRun({ text: opt, font, size: bodySize })],
              })
            );
          }
        }
      }

      const linesCount = Math.min(8, Math.max(0, Number(q.workspaceLines || 0)));
      for (let i = 0; i < linesCount; i++) {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { before: 60 },
            children: [
              new TextRun({
                text: '........................................................................................................................................',
                font,
                size: smallSize,
                color: '888888',
              }),
            ],
          })
        );
      }
    }
  }

  // Answer Key on new page
  const answerRows = [];
  for (const sec of exam.sections) {
    for (const q of sec.questions) {
      if (q.answer || q.explanation) {
        answerRows.push({ number: q.number || 'Câu', answer: q.answer, explanation: q.explanation });
      }
    }
  }

  if (includeAnswers && answerRows.length > 0) {
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [new TextRun({ text: 'ĐÁP ÁN & HƯỚNG DẪN CHẤM', font, size: 28, bold: true })],
      })
    );

    for (const row of answerRows) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          children: [
            new TextRun({ text: `${row.number}: `, font, size: bodySize, bold: true }),
            new TextRun({ text: row.answer || '', font, size: bodySize, bold: true }),
            ...(row.explanation
              ? [new TextRun({ text: `\nHướng dẫn: ${row.explanation}`, font, size: smallSize, italics: true })]
              : []),
          ],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, right: 900, bottom: 900, left: 1080 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${makeFileSlug(exam)}.docx`);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Export structured exam to A4 Print-to-PDF view (100% lossless Vietnamese Unicode & math symbols).
 */
export function exportExamToPdf(examInput, { includeAnswers = true } = {}) {
  const exam =
    typeof examInput === 'string'
      ? parseExamPayload(examInput) || buildFallbackExamFromText(examInput)
      : examInput;

  const sectionsHtml = exam.sections
    .map((sec) => {
      const qsHtml = sec.questions
        .map((q) => {
          const optsHtml =
            q.options && q.options.length > 0
              ? `<div class="opts ${q.options.every((o) => o.length <= 24) ? 'opts-grid' : 'opts-col'}">${q.options
                  .map((o) => `<div>${escapeHtml(o)}</div>`)
                  .join('')}</div>`
              : '';
          const linesHtml =
            q.workspaceLines > 0
              ? Array.from({ length: Math.min(8, q.workspaceLines) })
                  .map(() => `<div class="dotted-line"></div>`)
                  .join('')
              : '';
          return `
            <div class="question">
              <div class="q-prompt">
                ${q.number ? `<strong>${escapeHtml(q.number)}${q.number.endsWith('.') || q.number.endsWith(':') ? ' ' : '. '}</strong>` : ''}
                <span>${escapeHtml(q.prompt).replace(/\n/g, '<br/>')}</span>
                ${q.points ? `<em class="pts">(${escapeHtml(q.points)})</em>` : ''}
              </div>
              ${optsHtml}
              ${linesHtml}
            </div>
          `;
        })
        .join('');

      return `
        <section class="exam-sec">
          <h3>${escapeHtml(sec.heading.toUpperCase())}${sec.instructions ? ` <span class="sec-inst">(${escapeHtml(sec.instructions)})</span>` : ''}</h3>
          ${qsHtml}
        </section>
      `;
    })
    .join('');

  const answerItems = [];
  for (const sec of exam.sections) {
    for (const q of sec.questions) {
      if (q.answer || q.explanation) {
        answerItems.push(
          `<div class="ans-item"><strong>${escapeHtml(q.number || 'Đáp án')}:</strong> <span class="ans-val">${escapeHtml(q.answer)}</span>${
            q.explanation ? `<div class="ans-exp"><em>Hướng dẫn:</em> ${escapeHtml(q.explanation).replace(/\n/g, '<br/>')}</div>` : ''
          }</div>`
        );
      }
    }
  }

  const answersHtml =
    includeAnswers && answerItems.length > 0
      ? `<div class="page-break"></div><h2 class="ans-title">ĐÁP ÁN & HƯỚNG DẪN CHẤM</h2>${answerItems.join('')}`
      : '';

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(exam.examHeader)} - ${escapeHtml(exam.subject)}</title>
  <style>
    @page { size: A4; margin: 16mm 16mm 16mm 20mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 13pt;
      line-height: 1.48;
      color: #111;
      margin: 0;
      padding: 18px 24px;
      background: #fff;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      margin-bottom: 16px;
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      border-radius: 10px;
      font-family: system-ui, sans-serif;
      font-size: 13px;
    }
    .btn-print {
      background: #4f46e5;
      color: #fff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      .toolbar { display: none !important; }
      body { padding: 0; }
    }
    .hdr-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    .hdr-table td { vertical-align: top; text-align: center; }
    .school { font-weight: bold; font-size: 11.5pt; text-transform: uppercase; }
    .title { font-weight: bold; font-size: 14pt; text-transform: uppercase; }
    .subj { font-weight: bold; font-size: 12.5pt; }
    .dur { font-style: italic; font-size: 11pt; }
    .info-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .info-table td { border: 1px solid #222; padding: 6px 10px; vertical-align: top; }
    .score-cell { width: 22%; text-align: center; font-weight: bold; font-size: 11pt; }
    .exam-sec h3 { font-size: 13pt; margin: 14px 0 6px; font-weight: bold; }
    .sec-inst { font-weight: normal; font-style: italic; font-size: 11.5pt; }
    .question { margin: 8px 0; break-inside: avoid; }
    .pts { font-size: 11pt; color: #333; }
    .opts { margin: 4px 0 4px 18px; }
    .opts-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px 12px; }
    .opts-col { display: flex; flex-direction: column; gap: 3px; }
    .dotted-line { border-bottom: 1px dotted #666; height: 22px; margin-left: 18px; }
    .page-break { page-break-before: always; }
    .ans-title { text-align: center; font-size: 14pt; margin: 0 0 12px; }
    .ans-item { margin: 8px 0; break-inside: avoid; }
    .ans-val { font-weight: bold; }
    .ans-exp { margin-left: 14px; font-size: 11.5pt; color: #222; }
  </style>
</head>
<body>
  <div class="toolbar">
    <span>📄 Bản xem trước chuẩn A4 — Bấm <b>In / Lưu thành PDF</b> và chọn đích <b>Save as PDF</b></span>
    <button class="btn-print" onclick="window.print()">🖨️ In / Lưu PDF</button>
  </div>
  <table class="hdr-table">
    <tr>
      <td style="width:44%">
        <div class="school">${escapeHtml(exam.schoolLine)}</div>
        <div>──────────</div>
      </td>
      <td style="width:56%">
        <div class="title">${escapeHtml(exam.examHeader)}</div>
        <div class="subj">${escapeHtml(exam.subject)}${exam.grade ? ` - ${escapeHtml(exam.grade)}` : ''}</div>
        <div class="dur">${escapeHtml(exam.duration)}</div>
      </td>
    </tr>
  </table>
  <table class="info-table">
    <tr>
      <td>
        <div>Họ và tên: .............................................................. &nbsp;&nbsp; Lớp: ..........</div>
        <div style="margin-top:6px;font-style:italic;font-size:11.5pt">Lời phê của thầy (cô): ....................................................................</div>
      </td>
      <td class="score-cell">ĐIỂM<div style="height:34px"></div></td>
    </tr>
  </table>
  ${exam.note ? `<p style="font-style:italic;font-size:11.5pt;margin:6px 0">${escapeHtml(exam.note)}</p>` : ''}
  ${sectionsHtml}
  ${answersHtml}
  <script>window.addEventListener('load', () => setTimeout(() => window.print(), 280));</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=1050');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    return true;
  }

  // Fallback iframe if browser blocked window.open popup
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 3000);
    }, 350);
  }
  return true;
}
