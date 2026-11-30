import {
  AlignmentType,
  Document as DocxDocument,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { saveAs } from 'file-saver';
import { TipTapDocument, TipTapNode } from '../types';

function sanitizeFileName(title: string): string {
  return (
    title
      .trim()
      .replace(/[<>:"/\\|?*]+/g, '-')
      .replace(/\s+/g, ' ')
      .slice(0, 120) || 'Untitled Document'
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serializeInlineMarkdown(nodes?: TipTapNode[]): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '  \n';
      if (node.type !== 'text' || !node.text) return '';
      let out = node.text;
      const marks = node.marks || [];
      for (const mark of marks) {
        if (mark.type === 'code') out = `\`${out}\``;
        else if (mark.type === 'bold') out = `**${out}**`;
        else if (mark.type === 'italic') out = `*${out}*`;
        else if (mark.type === 'underline') out = `__${out}__`;
        else if (mark.type === 'strike') out = `~~${out}~~`;
      }
      return out;
    })
    .join('');
}

function serializeInlineText(nodes?: TipTapNode[]): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '\n';
      return node.text || '';
    })
    .join('');
}

function serializeInlineHtml(nodes?: TipTapNode[]): string {
  if (!nodes) return '';
  return nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '<br />';
      if (node.type !== 'text' || !node.text) return '';
      let out = escapeHtml(node.text);
      const marks = node.marks || [];
      for (const mark of marks) {
        if (mark.type === 'code') out = `<code>${out}</code>`;
        else if (mark.type === 'bold') out = `<strong>${out}</strong>`;
        else if (mark.type === 'italic') out = `<em>${out}</em>`;
        else if (mark.type === 'underline') out = `<u>${out}</u>`;
        else if (mark.type === 'strike') out = `<s>${out}</s>`;
      }
      return out;
    })
    .join('');
}

export function serializeTipTapToMarkdown(content: TipTapDocument): string {
  const blocks = content.content || [];
  const lines: string[] = [];

  for (const node of blocks) {
    switch (node.type) {
      case 'heading': {
        const level = Math.min(Math.max(Number(node.attrs?.level || 1), 1), 3);
        lines.push(`${'#'.repeat(level)} ${serializeInlineMarkdown(node.content)}`);
        lines.push('');
        break;
      }
      case 'paragraph': {
        lines.push(serializeInlineMarkdown(node.content));
        lines.push('');
        break;
      }
      case 'bulletList': {
        for (const item of node.content || []) {
          const itemText = (item.content || [])
            .map((child) => serializeInlineMarkdown(child.content))
            .join(' ');
          lines.push(`- ${itemText}`);
        }
        lines.push('');
        break;
      }
      case 'orderedList': {
        (node.content || []).forEach((item, index) => {
          const itemText = (item.content || [])
            .map((child) => serializeInlineMarkdown(child.content))
            .join(' ');
          lines.push(`${index + 1}. ${itemText}`);
        });
        lines.push('');
        break;
      }
      case 'blockquote': {
        for (const child of node.content || []) {
          lines.push(`> ${serializeInlineMarkdown(child.content)}`);
        }
        lines.push('');
        break;
      }
      case 'codeBlock': {
        lines.push('```');
        lines.push(serializeInlineText(node.content));
        lines.push('```');
        lines.push('');
        break;
      }
      case 'horizontalRule': {
        lines.push('---');
        lines.push('');
        break;
      }
      default:
        break;
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function serializeTipTapToPlainText(content: TipTapDocument): string {
  const blocks = content.content || [];
  const lines: string[] = [];

  for (const node of blocks) {
    if (node.type === 'bulletList') {
      for (const item of node.content || []) {
        const txt = (item.content || []).map((c) => serializeInlineText(c.content)).join(' ');
        lines.push(`• ${txt}`);
      }
      lines.push('');
    } else if (node.type === 'orderedList') {
      (node.content || []).forEach((item, idx) => {
        const txt = (item.content || []).map((c) => serializeInlineText(c.content)).join(' ');
        lines.push(`${idx + 1}. ${txt}`);
      });
      lines.push('');
    } else if (node.type === 'blockquote') {
      for (const child of node.content || []) {
        lines.push(serializeInlineText(child.content));
      }
      lines.push('');
    } else if (node.type === 'horizontalRule') {
      lines.push('---');
      lines.push('');
    } else {
      lines.push(serializeInlineText(node.content));
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function serializeTipTapToHtml(title: string, content: TipTapDocument): string {
  const blocks = content.content || [];
  const bodyParts: string[] = [];

  for (const node of blocks) {
    const align = node.attrs?.textAlign ? ` style="text-align:${String(node.attrs.textAlign)}"` : '';
    switch (node.type) {
      case 'heading': {
        const level = Math.min(Math.max(Number(node.attrs?.level || 1), 1), 3);
        bodyParts.push(`<h${level}${align}>${serializeInlineHtml(node.content)}</h${level}>`);
        break;
      }
      case 'paragraph':
        bodyParts.push(`<p${align}>${serializeInlineHtml(node.content) || '&nbsp;'}</p>`);
        break;
      case 'bulletList': {
        const items = (node.content || [])
          .map(
            (item) =>
              `<li>${(item.content || []).map((c) => serializeInlineHtml(c.content)).join(' ')}</li>`
          )
          .join('');
        bodyParts.push(`<ul>${items}</ul>`);
        break;
      }
      case 'orderedList': {
        const items = (node.content || [])
          .map(
            (item) =>
              `<li>${(item.content || []).map((c) => serializeInlineHtml(c.content)).join(' ')}</li>`
          )
          .join('');
        bodyParts.push(`<ol>${items}</ol>`);
        break;
      }
      case 'blockquote': {
        const inner = (node.content || [])
          .map((c) => `<p>${serializeInlineHtml(c.content)}</p>`)
          .join('');
        bodyParts.push(`<blockquote>${inner}</blockquote>`);
        break;
      }
      case 'codeBlock':
        bodyParts.push(`<pre><code>${escapeHtml(serializeInlineText(node.content))}</code></pre>`);
        break;
      case 'horizontalRule':
        bodyParts.push('<hr />');
        break;
      default:
        break;
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 780px; margin: 40px auto; padding: 0 24px; color: #0f172a; line-height: 1.7; }
    h1, h2, h3 { color: #0f172a; margin-top: 1.2em; }
    blockquote { border-left: 3px solid #cbd5e1; padding-left: 16px; color: #475569; margin: 16px 0; }
    pre { background: #f1f5f9; padding: 14px; border-radius: 6px; overflow-x: auto; }
    code { background: #f1f5f9; padding: 2px 5px; border-radius: 4px; }
  </style>
</head>
<body>
${bodyParts.join('\n')}
</body>
</html>
`;
}

function mapDocxAlignment(align?: unknown) {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    default:
      return AlignmentType.LEFT;
  }
}

function buildDocxRuns(nodes?: TipTapNode[]): TextRun[] {
  if (!nodes || nodes.length === 0) {
    return [new TextRun({ text: '' })];
  }
  return nodes.map((node) => {
    if (node.type === 'hardBreak') {
      return new TextRun({ break: 1 });
    }
    const marks = node.marks || [];
    return new TextRun({
      text: node.text || '',
      bold: marks.some((m) => m.type === 'bold'),
      italics: marks.some((m) => m.type === 'italic'),
      underline: marks.some((m) => m.type === 'underline') ? {} : undefined,
      strike: marks.some((m) => m.type === 'strike'),
    });
  });
}

export async function exportAsDocx(title: string, content: TipTapDocument): Promise<void> {
  const paragraphs: Paragraph[] = [];

  for (const node of content.content || []) {
    const alignment = mapDocxAlignment(node.attrs?.textAlign);

    if (node.type === 'heading') {
      const level = Number(node.attrs?.level || 1);
      const heading =
        level === 1
          ? HeadingLevel.HEADING_1
          : level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      paragraphs.push(
        new Paragraph({
          heading,
          alignment,
          children: buildDocxRuns(node.content),
        })
      );
    } else if (node.type === 'bulletList') {
      for (const item of node.content || []) {
        const inlineNodes = (item.content || []).flatMap((c) => c.content || []);
        paragraphs.push(
          new Paragraph({
            bullet: { level: 0 },
            children: buildDocxRuns(inlineNodes),
          })
        );
      }
    } else if (node.type === 'orderedList') {
      (node.content || []).forEach((item, idx) => {
        const inlineNodes = (item.content || []).flatMap((c) => c.content || []);
        paragraphs.push(
          new Paragraph({
            children: [new TextRun({ text: `${idx + 1}. ` }), ...buildDocxRuns(inlineNodes)],
          })
        );
      });
    } else if (node.type === 'blockquote') {
      for (const child of node.content || []) {
        paragraphs.push(
          new Paragraph({
            indent: { left: 720 },
            children: buildDocxRuns(child.content),
          })
        );
      }
    } else if (node.type === 'codeBlock') {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: serializeInlineText(node.content), font: 'Consolas' })],
        })
      );
    } else {
      paragraphs.push(
        new Paragraph({
          alignment,
          children: buildDocxRuns(node.content),
        })
      );
    }
  }

  const doc = new DocxDocument({
    sections: [{ children: paragraphs.length > 0 ? paragraphs : [new Paragraph('')] }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${sanitizeFileName(title)}.docx`);
}

export function exportAsMarkdown(title: string, content: TipTapDocument): void {
  const md = serializeTipTapToMarkdown(content);
  saveAs(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${sanitizeFileName(title)}.md`);
}

export function exportAsText(title: string, content: TipTapDocument): void {
  const txt = serializeTipTapToPlainText(content);
  saveAs(new Blob([txt], { type: 'text/plain;charset=utf-8' }), `${sanitizeFileName(title)}.txt`);
}

export function exportAsHtml(title: string, content: TipTapDocument): void {
  const html = serializeTipTapToHtml(title, content);
  saveAs(new Blob([html], { type: 'text/html;charset=utf-8' }), `${sanitizeFileName(title)}.html`);
}

export function exportAsJson(title: string, content: TipTapDocument): void {
  const json = JSON.stringify({ title, content }, null, 2);
  saveAs(
    new Blob([json], { type: 'application/json;charset=utf-8' }),
    `${sanitizeFileName(title)}.json`
  );
}
