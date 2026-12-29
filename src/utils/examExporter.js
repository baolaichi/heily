import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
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
 * Normalize stray LaTeX or control chars into clean Vietnamese Unicode math text
 * so Word (.docx), PDF (A4), and Chat never show raw `$`, `\frac`, or broken fonts.
 */
export function cleanMathText(input) {
  if (input == null) return '';
  let s = String(input);
  // Recover accidental \f (form feed) or \t (tab) from unescaped \frac / \times in JSON
  s = s.replace(/\u000crac/g, '\\frac').replace(/\u0009imes/g, '\\times').replace(/\u0009ext/g, '\\text');
  // Strip $...$ math delimiters
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, '$1').replace(/\$([^$]+)\$/g, '$1');
  // Convert common LaTeX commands to clean Unicode
  s = s
    .replace(/\\(?:d|t)?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2')
    .replace(/\\text\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\leq?/g, '≤')
    .replace(/\\geq?/g, '≥')
    .replace(/\\neq?/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\pi/g, 'π')
    .replace(/\^\s*\{?\\circ\}?/g, '°')
    .replace(/\\circ/g, '°')
    .replace(/\^2\b|\^\{2\}/g, '²')
    .replace(/\^3\b|\^\{3\}/g, '³')
    .replace(/\\left\s*([(\[{|])/g, '$1')
    .replace(/\\right\s*([)\]}|])/g, '$1')
    .replace(/\\[,;! ]/g, ' ')
    .replace(/\\[a-zA-Z]+/g, '');
  return s.replace(/[ \t]{2,}/g, ' ').trim();
}

function sanitizeJsonString(raw) {
  // Replace unescaped LaTeX backslashes before JSON.parse so \frac, \times, \sqrt don't corrupt JSON
  return raw
    .replace(/\\(frac|dfrac|tfrac|times|div|cdot|sqrt|text|left|right|le|leq|ge|geq|ne|neq|approx|pi|circ|pm)/g, '\\\\$1')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');
}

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
    const openTag = rawText.match(/<EXAM_JSON>\s*([\s\S]*)$/i);
    if (openTag) {
      jsonStr = openTag[1].trim();
    } else {
      const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (fenceMatch) jsonStr = fenceMatch[1].trim();
    }
  }

  if (!jsonStr) {
    const firstBrace = rawText.indexOf('{');
    const lastBrace = rawText.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace && rawText.includes('"sections"')) {
      jsonStr = rawText.slice(firstBrace, lastBrace + 1);
    }
  }

  if (!jsonStr) return null;

  let parsed = null;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    try {
      parsed = JSON.parse(sanitizeJsonString(jsonStr));
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') return null;

  const sections = Array.isArray(parsed.sections)
    ? parsed.sections.map((sec, sIdx) => ({
        heading: cleanMathText(sec?.heading || `PHẦN ${sIdx + 1}`),
        instructions: sec?.instructions ? cleanMathText(sec.instructions) : '',
        questions: Array.isArray(sec?.questions)
          ? sec.questions.map((q, qIdx) => ({
              number: cleanMathText(q?.number || `Câu ${qIdx + 1}`),
              prompt: cleanMathText(q?.prompt || ''),
              points: q?.points ? cleanMathText(q.points) : '',
              options: Array.isArray(q?.options) ? q.options.map((o) => cleanMathText(o)) : [],
              gridItems: Array.isArray(q?.gridItems) ? q.gridItems.map((g) => cleanMathText(g)) : [],
              gridCols: Number(q?.gridCols || 0),
              visual: q?.visual && typeof q.visual === 'object' ? q.visual : null,
              workspaceLines: Number(q?.workspaceLines || 0),
              answer: q?.answer ? cleanMathText(q.answer) : '',
              explanation: q?.explanation ? cleanMathText(q.explanation) : '',
            }))
          : [],
      }))
    : [];

  if (sections.length === 0) return null;

  return {
    schoolLine: parsed.schoolLine === '' ? '' : cleanMathText(parsed.schoolLine || 'TRƯỜNG TIỂU HỌC ........................'),
    examHeader: parsed.examHeader === '' ? '' : cleanMathText(parsed.examHeader || 'ĐỀ KIỂM TRA ĐỊNH KỲ'),
    subject: parsed.subject === '' ? '' : cleanMathText(parsed.subject || 'Môn: Toán'),
    grade: cleanMathText(parsed.grade || ''),
    duration: parsed.duration === '' ? '' : cleanMathText(parsed.duration || 'Thời gian làm bài: 40 phút'),
    note: parsed.note ? cleanMathText(parsed.note) : '',
    sections,
  };
}

/**
 * Fallback converter when user wants to export any plain AI response into Word/PDF.
 */
export function buildFallbackExamFromText(text, fallbackTitle = 'TÀI LIỆU & ĐỀ BÀI') {
  const clean = cleanMathText(
    String(text || '')
      .replace(/<EXAM_JSON>[\s\S]*?<\/EXAM_JSON>/gi, '')
      .replace(/<\/?EXAM_JSON>/gi, '')
      .trim()
  );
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
      const ptsLabel = q.points ? ` (${q.points})` : '';
      const prefix = q.number ? `**${q.number}${ptsLabel}:** ` : '';
      parts.push(`${prefix}${q.prompt}`);
      if (q.gridItems?.length) {
        parts.push(q.gridItems.join('   |   '));
      }
      if (q.visual?.type === 'counting_groups') {
        parts.push(`[Hình minh họa: Nhóm ${q.visual.leftCount || 3} hình và Nhóm ${q.visual.rightCount || 2} hình]`);
      } else if (q.visual?.type === 'triangle_count') {
        parts.push(`[Hình vẽ: ${q.visual.caption || 'Có .... hình tam giác.'}]`);
      }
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
    if (sec.heading && sec.heading !== 'NỘI DUNG') {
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
    }

    for (const q of sec.questions) {
      const runs = [];
      if (q.number) {
        const cleanNum = q.number.replace(/[:.]+$/, '');
        const ptsText = q.points ? ` (${q.points})` : '';
        runs.push(new TextRun({ text: `${cleanNum}${ptsText}: `, font, size: bodySize, bold: true }));
      }
      runs.push(new TextRun({ text: q.prompt, font, size: bodySize }));

      children.push(
        new Paragraph({
          spacing: { before: 120, after: 40 },
          children: runs,
        })
      );

      if (q.gridItems && q.gridItems.length > 0) {
        const cols = Math.max(1, Math.min(5, Number(q.gridCols || (q.gridItems.length >= 4 ? 2 : q.gridItems.length))));
        const rows = [];
        for (let r = 0; r < q.gridItems.length; r += cols) {
          const cells = [];
          for (let c = 0; c < cols; c++) {
            const txt = q.gridItems[r + c] || '';
            cells.push(
              new TableCell({
                width: { size: Math.floor(100 / cols), type: WidthType.PERCENTAGE },
                borders: noBorder,
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [
                  new Paragraph({
                    alignment: cols >= 3 ? AlignmentType.CENTER : AlignmentType.LEFT,
                    children: txt.split('□').flatMap((part, idx, arr) => {
                      const out = [];
                      if (part) out.push(new TextRun({ text: part, font, size: bodySize }));
                      if (idx < arr.length - 1) {
                        out.push(new TextRun({ text: '  ☐  ', font: 'Segoe UI Symbol', size: 32 }));
                      }
                      return out;
                    }),
                  }),
                ],
              })
            );
          }
          rows.push(new TableRow({ children: cells }));
        }
        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
      }

      if (q.visual) {
        const img = renderVisualToPngBytes(q.visual);
        if (img) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 80, after: 80 },
              children: [
                new ImageRun({
                  data: img.bytes,
                  transformation: { width: img.width, height: img.height },
                  type: 'png',
                }),
              ],
            })
          );
        }
      }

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
            indent: { left: 180 },
            spacing: { before: 140, after: 40 },
            border: {
              bottom: { style: BorderStyle.DOTTED, size: 6, color: '222222' },
            },
            children: [new TextRun({ text: ' ', font, size: smallSize })],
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

function drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.stroke();
}

/**
 * Render visual question diagram (counting_groups / triangle_count) to crisp PNG bytes for Word (.docx).
 */
function renderVisualToPngBytes(visual) {
  if (!visual || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const scale = 2;

  if (visual.type === 'counting_groups') {
    const w = 420;
    const h = 135;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111111';
    ctx.fillStyle = '#111111';
    ctx.lineWidth = 1.4;

    const leftCount = Math.max(1, Math.min(8, Number(visual.leftCount || 3)));
    const rightCount = Math.max(1, Math.min(8, Number(visual.rightCount || 2)));
    const sym = String(visual.symbol || '★');
    const connector = String(visual.connector || 'và');
    const answerBoxes = Math.max(3, Math.min(7, Number(visual.answerBoxes || 5)));

    const drawGroupBox = (x, y, bw, bh, count) => {
      ctx.strokeRect(x, y, bw, bh);
      const cols = Math.min(4, count);
      const rows = Math.ceil(count / cols);
      const cellW = bw / (cols + 0.5);
      const cellH = bh / (rows + 0.4);
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = x + (col + 0.75) * cellW;
        const cy = y + (row + 0.7) * cellH;
        if (sym === '●' || sym === '○') {
          ctx.beginPath();
          ctx.arc(cx, cy, 9, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          drawStarShape(ctx, cx, cy, 5, 11, 5);
        }
      }
    };

    drawGroupBox(24, 12, 150, 56, leftCount);
    ctx.font = 'bold 14px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText(connector, 210, 44);
    drawGroupBox(246, 12, 150, 56, rightCount);

    // Connected answer equation boxes below
    const boxSize = 30;
    const totalW = answerBoxes * boxSize;
    const startX = (w - totalW) / 2;
    for (let i = 0; i < answerBoxes; i++) {
      ctx.strokeRect(startX + i * boxSize, 88, boxSize, boxSize);
    }

    const b64 = canvas.toDataURL('image/png').split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, width: w * 0.78, height: h * 0.78 };
  }

  if (visual.type === 'triangle_count') {
    const w = 360;
    const h = 135;
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111111';
    ctx.fillStyle = '#111111';
    ctx.lineWidth = 1.6;

    const variant = visual.variant || 'center_split';
    if (variant === 'grid_squares') {
      const s = 44;
      ctx.strokeRect(30, 22, s * 2, s * 2);
      ctx.beginPath();
      ctx.moveTo(30 + s, 22);
      ctx.lineTo(30 + s, 22 + s * 2);
      ctx.moveTo(30, 22 + s);
      ctx.lineTo(30 + s * 2, 22 + s);
      ctx.stroke();
    } else {
      const top = [95, 16];
      const left = [26, 118];
      const right = [164, 118];
      ctx.beginPath();
      ctx.moveTo(top[0], top[1]);
      ctx.lineTo(left[0], left[1]);
      ctx.lineTo(right[0], right[1]);
      ctx.closePath();
      ctx.stroke();

      if (variant === 'apex_split_2') {
        ctx.beginPath();
        ctx.moveTo(top[0], top[1]);
        ctx.lineTo(72, 118);
        ctx.moveTo(top[0], top[1]);
        ctx.lineTo(118, 118);
        ctx.stroke();
      } else if (variant === 'apex_split_1') {
        ctx.beginPath();
        ctx.moveTo(top[0], top[1]);
        ctx.lineTo(95, 118);
        ctx.stroke();
      } else {
        // center_split (4 triangles)
        const mid = [95, 86];
        ctx.beginPath();
        ctx.moveTo(top[0], top[1]);
        ctx.lineTo(mid[0], mid[1]);
        ctx.moveTo(left[0], left[1]);
        ctx.lineTo(mid[0], mid[1]);
        ctx.moveTo(right[0], right[1]);
        ctx.lineTo(mid[0], mid[1]);
        ctx.stroke();
      }
    }

    ctx.font = '15px "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(visual.caption || 'Có .... hình tam giác.'), 192, 74);

    const b64 = canvas.toDataURL('image/png').split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, width: w * 0.78, height: h * 0.78 };
  }

  return null;
}

function renderVisualSvgHtml(visual) {
  if (!visual) return '';
  if (visual.type === 'counting_groups') {
    const leftCount = Math.max(1, Math.min(8, Number(visual.leftCount || 3)));
    const rightCount = Math.max(1, Math.min(8, Number(visual.rightCount || 2)));
    const connector = escapeHtml(visual.connector || 'và');
    const answerBoxes = Math.max(3, Math.min(7, Number(visual.answerBoxes || 5)));

    const renderStarsSvg = (count) => {
      const cols = Math.min(4, count);
      const rows = Math.ceil(count / cols);
      const w = 156;
      const h = rows > 1 ? 74 : 52;
      const cellW = w / (cols + 0.5);
      const cellH = h / (rows + 0.4);
      let stars = '';
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = (col + 0.75) * cellW;
        const cy = (row + 0.7) * cellH;
        const pts = [];
        let rot = (Math.PI / 2) * 3;
        const step = Math.PI / 5;
        for (let k = 0; k < 5; k++) {
          pts.push(`${(cx + Math.cos(rot) * 11).toFixed(1)},${(cy + Math.sin(rot) * 11).toFixed(1)}`);
          rot += step;
          pts.push(`${(cx + Math.cos(rot) * 4.8).toFixed(1)},${(cy + Math.sin(rot) * 4.8).toFixed(1)}`);
          rot += step;
        }
        stars += `<polygon points="${pts.join(' ')}" fill="none" stroke="#111" stroke-width="1.2"/>`;
      }
      return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="border:1.2px solid #111;background:#fff">${stars}</svg>`;
    };

    const eqBoxes = Array.from({ length: answerBoxes }).map(() => `<span class="eq-box"></span>`).join('');
    return `
      <div class="vis-counting">
        <div class="vis-groups">
          ${renderStarsSvg(leftCount)}
          <span class="vis-conn">${connector}</span>
          ${renderStarsSvg(rightCount)}
        </div>
        <div class="vis-eq">${eqBoxes}</div>
      </div>
    `;
  }
  if (visual.type === 'triangle_count') {
    const variant = visual.variant || 'center_split';
    let inner = '';
    if (variant === 'grid_squares') {
      inner = `<rect x="20" y="14" width="88" height="88" fill="none" stroke="#111" stroke-width="1.6"/>
        <line x1="64" y1="14" x2="64" y2="102" stroke="#111" stroke-width="1.4"/>
        <line x1="20" y1="58" x2="108" y2="58" stroke="#111" stroke-width="1.4"/>`;
    } else if (variant === 'apex_split_2') {
      inner = `<polygon points="75,10 15,106 135,106" fill="none" stroke="#111" stroke-width="1.6"/>
        <line x1="75" y1="10" x2="55" y2="106" stroke="#111" stroke-width="1.4"/>
        <line x1="75" y1="10" x2="95" y2="106" stroke="#111" stroke-width="1.4"/>`;
    } else if (variant === 'apex_split_1') {
      inner = `<polygon points="75,10 15,106 135,106" fill="none" stroke="#111" stroke-width="1.6"/>
        <line x1="75" y1="10" x2="75" y2="106" stroke="#111" stroke-width="1.4"/>`;
    } else {
      inner = `<polygon points="75,10 15,106 135,106" fill="none" stroke="#111" stroke-width="1.6"/>
        <line x1="75" y1="10" x2="75" y2="76" stroke="#111" stroke-width="1.4"/>
        <line x1="15" y1="106" x2="75" y2="76" stroke="#111" stroke-width="1.4"/>
        <line x1="135" y1="106" x2="75" y2="76" stroke="#111" stroke-width="1.4"/>`;
    }
    return `
      <div class="vis-geo">
        <svg width="155" height="116" viewBox="0 0 155 116">${inner}</svg>
        <span class="vis-cap">${escapeHtml(visual.caption || 'Có .... hình tam giác.')}</span>
      </div>
    `;
  }
  return '';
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
          const colsCount = Math.max(
            1,
            Math.min(5, Number(q.gridCols || (q.gridItems?.length >= 4 ? 2 : q.gridItems?.length || 1)))
          );
          const gridHtml =
            q.gridItems && q.gridItems.length > 0
              ? `<div class="q-grid ${colsCount >= 3 ? 'q-grid-center' : 'q-grid-two'}" style="grid-template-columns: repeat(${colsCount}, minmax(0, 1fr))">${q.gridItems
                  .map((g) => `<div>${escapeHtml(g).replace(/□/g, '<span class="box-sq"></span>')}</div>`)
                  .join('')}</div>`
              : '';
          const visualHtml = renderVisualSvgHtml(q.visual);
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
          const cleanNum = q.number ? q.number.replace(/[:.]+$/, '') : '';
          const ptsInline = q.points ? ` (${q.points})` : '';
          return `
            <div class="question">
              <div class="q-prompt">
                ${cleanNum ? `<strong>${escapeHtml(cleanNum)}${escapeHtml(ptsInline)}: </strong>` : ''}
                <span>${escapeHtml(q.prompt).replace(/\n/g, '<br/>').replace(/□/g, '<span class="box-sq"></span>')}</span>
              </div>
              ${gridHtml}
              ${visualHtml}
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
    .q-grid { display: grid; gap: 12px 14px; margin: 8px 0 8px 18px; align-items: center; }
    .q-grid-center { text-align: center; margin-left: 0; }
    .q-grid-two { padding-left: 36px; row-gap: 14px; }
    .box-sq { display: inline-block; width: 25px; height: 25px; border: 1.3px solid #111; vertical-align: middle; margin: 0 4px; }
    .vis-counting { margin: 10px 0 10px 0; display: flex; flex-direction: column; align-items: center; gap: 12px; }
    .vis-groups { display: flex; align-items: center; gap: 22px; }
    .vis-conn { font-weight: bold; font-size: 12.5pt; }
    .vis-eq { display: flex; }
    .eq-box { width: 30px; height: 30px; border: 1.3px solid #111; margin-left: -1.3px; }
    .vis-geo { display: flex; align-items: center; gap: 26px; margin: 8px 0 8px 28px; }
    .vis-cap { font-size: 13pt; }
    .dotted-line { border-bottom: 1.5px dotted #111; height: 24px; margin-left: 12px; }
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
