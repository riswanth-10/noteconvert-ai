import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { QaItem } from '../types';
import { htmlToPlainText, sanitizeFileName } from './noteUtils';

export interface ExportPayload {
  title: string;
  category: string;
  contentHtml: string;
  summary?: string;
  keyPoints?: string[];
  qaItems?: QaItem[];
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface ParsedBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'ul-item' | 'ol-item';
  index?: number;
  runs: Array<{ text: string; bold: boolean; italic: boolean; underline: boolean }>;
}

function parseRunsFromNode(
  node: Node,
  style: { bold: boolean; italic: boolean; underline: boolean },
  out: Array<{ text: string; bold: boolean; italic: boolean; underline: boolean }>,
): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const val = node.textContent ?? '';
    if (val) out.push({ text: val, ...style });
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') {
    out.push({ text: '\n', ...style });
    return;
  }
  const nextStyle = {
    bold: style.bold || tag === 'b' || tag === 'strong',
    italic: style.italic || tag === 'i' || tag === 'em',
    underline: style.underline || tag === 'u',
  };
  el.childNodes.forEach((child) => parseRunsFromNode(child, nextStyle, out));
}

function parseHtmlBlocks(html: string): ParsedBlock[] {
  const container = document.createElement('div');
  container.innerHTML = html;
  const blocks: ParsedBlock[] = [];

  const pushRuns = (type: ParsedBlock['type'], el: Node, index?: number) => {
    const runs: ParsedBlock['runs'] = [];
    parseRunsFromNode(el, { bold: false, italic: false, underline: false }, runs);
    const hasContent = runs.some((r) => r.text.trim().length > 0);
    if (hasContent) blocks.push({ type, index, runs });
  };

  container.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      if ((child.textContent ?? '').trim()) {
        blocks.push({
          type: 'p',
          runs: [{ text: (child.textContent ?? '').trim(), bold: false, italic: false, underline: false }],
        });
      }
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'h1') pushRuns('h1', el);
    else if (tag === 'h2') pushRuns('h2', el);
    else if (tag === 'h3' || tag === 'h4') pushRuns('h3', el);
    else if (tag === 'ul') {
      Array.from(el.children).forEach((li) => {
        if (li.tagName.toLowerCase() === 'li') pushRuns('ul-item', li);
      });
    } else if (tag === 'ol') {
      let i = 1;
      Array.from(el.children).forEach((li) => {
        if (li.tagName.toLowerCase() === 'li') {
          pushRuns('ol-item', li, i);
          i += 1;
        }
      });
    } else {
      pushRuns('p', el);
    }
  });

  return blocks;
}

export function downloadAsTxt(payload: ExportPayload): void {
  const parts: string[] = [];
  parts.push(payload.title || 'Converted Note');
  parts.push(`Category: ${payload.category}`);
  parts.push('='.repeat(Math.min(60, Math.max(20, (payload.title || 'Converted Note').length))));
  parts.push('');
  parts.push(htmlToPlainText(payload.contentHtml));

  if (payload.summary?.trim()) {
    parts.push('', 'Summary', '-'.repeat(16), payload.summary.trim());
  }
  if (payload.keyPoints?.length) {
    parts.push('', 'Key Points', '-'.repeat(16), ...payload.keyPoints.map((pt) => `• ${pt}`));
  }
  if (payload.qaItems?.length) {
    parts.push('', 'Study Questions & Answers', '-'.repeat(28));
    payload.qaItems.forEach((item, idx) => {
      parts.push(`Q${idx + 1}: ${item.question}`);
      parts.push(`A${idx + 1}: ${item.answer}`, '');
    });
  }

  const blob = new Blob([parts.join('\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFileName(payload.title)}.txt`);
}

export async function downloadAsDocx(payload: ExportPayload): Promise<void> {
  const blocks = parseHtmlBlocks(payload.contentHtml);
  const children: Paragraph[] = [
    new Paragraph({
      text: payload.title || 'Converted Note',
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Category: ${payload.category}`,
          italics: true,
          color: '64748B',
          size: 20,
        }),
      ],
      spacing: { after: 280 },
    }),
  ];

  blocks.forEach((block) => {
    const runs = block.runs.map(
      (r) =>
        new TextRun({
          text: r.text,
          bold: r.bold || block.type === 'h1' || block.type === 'h2' || block.type === 'h3',
          italics: r.italic,
          underline: r.underline ? {} : undefined,
        }),
    );

    if (block.type === 'h1') {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs, spacing: { before: 240, after: 100 } }));
    } else if (block.type === 'h2') {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs, spacing: { before: 200, after: 80 } }));
    } else if (block.type === 'h3') {
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: runs, spacing: { before: 160, after: 60 } }));
    } else if (block.type === 'ul-item') {
      children.push(new Paragraph({ bullet: { level: 0 }, children: runs, spacing: { after: 60 } }));
    } else if (block.type === 'ol-item') {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `${block.index ?? 1}. `, bold: true }), ...runs],
          indent: { left: 360 },
          spacing: { after: 60 },
        }),
      );
    } else {
      children.push(new Paragraph({ children: runs, spacing: { after: 140 } }));
    }
  });

  if (payload.summary?.trim()) {
    children.push(
      new Paragraph({ text: 'Summary', heading: HeadingLevel.HEADING_2, spacing: { before: 320, after: 100 } }),
      new Paragraph({ text: payload.summary.trim(), spacing: { after: 160 } }),
    );
  }

  if (payload.keyPoints?.length) {
    children.push(
      new Paragraph({ text: 'Important Points', heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 100 } }),
    );
    payload.keyPoints.forEach((pt) => {
      children.push(new Paragraph({ text: pt, bullet: { level: 0 }, spacing: { after: 60 } }));
    });
  }

  if (payload.qaItems?.length) {
    children.push(
      new Paragraph({
        text: 'Study Questions & Answers',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 280, after: 120 },
      }),
    );
    payload.qaItems.forEach((item, idx) => {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `Q${idx + 1}: ${item.question}`, bold: true })],
          spacing: { before: 100, after: 40 },
        }),
        new Paragraph({
          children: [new TextRun({ text: `A: ${item.answer}` })],
          spacing: { after: 100 },
        }),
      );
    });
  }

  const doc = new Document({
    creator: 'NoteConvert AI',
    title: payload.title || 'Converted Note',
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFileName(payload.title)}.docx`);
}

export function downloadAsPdf(payload: ExportPayload): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;
  let y = 60;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      pdf.addPage();
      y = 56;
    }
  };

  const writeWrapped = (text: string, fontSize: number, style: 'normal' | 'bold' | 'italic', color: [number, number, number], extraAfter = 8, indent = 0) => {
    pdf.setFont('helvetica', style);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...color);
    const lines = pdf.splitTextToSize(text, maxWidth - indent) as string[];
    const lineHeight = fontSize * 1.45;
    lines.forEach((line) => {
      ensureSpace(lineHeight);
      pdf.text(line, margin + indent, y);
      y += lineHeight;
    });
    y += extraAfter;
  };

  // Document header
  writeWrapped(payload.title || 'Converted Note', 20, 'bold', [15, 23, 42], 4);
  writeWrapped(`Category: ${payload.category}`, 10, 'italic', [100, 116, 139], 10);
  pdf.setDrawColor(219, 234, 254);
  pdf.setLineWidth(1.2);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 20;

  const blocks = parseHtmlBlocks(payload.contentHtml);
  blocks.forEach((block) => {
    const plain = block.runs.map((r) => r.text).join('').trim();
    if (!plain) return;
    if (block.type === 'h1') {
      y += 6;
      writeWrapped(plain, 15, 'bold', [15, 23, 42], 6);
    } else if (block.type === 'h2') {
      y += 4;
      writeWrapped(plain, 13, 'bold', [30, 41, 59], 5);
    } else if (block.type === 'h3') {
      writeWrapped(plain, 11.5, 'bold', [51, 65, 85], 4);
    } else if (block.type === 'ul-item') {
      writeWrapped(`•  ${plain}`, 10.5, 'normal', [30, 41, 59], 4, 14);
    } else if (block.type === 'ol-item') {
      writeWrapped(`${block.index ?? 1}.  ${plain}`, 10.5, 'normal', [30, 41, 59], 4, 14);
    } else {
      const hasBoldOnly = block.runs.length > 0 && block.runs.every((r) => r.bold);
      writeWrapped(plain, 10.5, hasBoldOnly ? 'bold' : 'normal', [30, 41, 59], 8);
    }
  });

  if (payload.summary?.trim()) {
    y += 12;
    writeWrapped('Summary', 13, 'bold', [29, 78, 216], 5);
    writeWrapped(payload.summary.trim(), 10.5, 'normal', [30, 41, 59], 10);
  }

  if (payload.keyPoints?.length) {
    y += 8;
    writeWrapped('Important Points', 13, 'bold', [29, 78, 216], 5);
    payload.keyPoints.forEach((pt) => {
      writeWrapped(`•  ${pt}`, 10.5, 'normal', [30, 41, 59], 4, 14);
    });
  }

  if (payload.qaItems?.length) {
    y += 10;
    writeWrapped('Study Questions & Answers', 13, 'bold', [29, 78, 216], 6);
    payload.qaItems.forEach((item, idx) => {
      writeWrapped(`Q${idx + 1}: ${item.question}`, 10.5, 'bold', [15, 23, 42], 2);
      writeWrapped(`A: ${item.answer}`, 10.5, 'normal', [51, 65, 85], 8, 12);
    });
  }

  // Page footer numbering
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(148, 163, 184);
    pdf.text(`NoteConvert AI  ·  Page ${i} of ${totalPages}`, margin, pageHeight - 26);
  }

  pdf.save(`${sanitizeFileName(payload.title)}.pdf`);
}
