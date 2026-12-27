import path from 'path';
import mammoth from 'mammoth';
import { HTMLElement, Node as HtmlNode, NodeType, parse as parseHtml } from 'node-html-parser';
import { EMPTY_TIPTAP_DOC, TipTapNode } from '../models/Document';
import { AppError } from './errors';

/**
 * Parses inline markdown formatting (**bold**, *italic*, __underline__, `code`)
 * into TipTap text nodes with marks.
 */
export function parseInlineMarkdown(text: string): TipTapNode[] {
  if (!text) return [];

  const nodes: TipTapNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push({
        type: 'text',
        text: token.slice(2, -2),
        marks: [{ type: 'bold' }],
      });
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push({
        type: 'text',
        text: token.slice(2, -2),
        marks: [{ type: 'underline' }],
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'italic' }],
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push({
        type: 'text',
        text: token.slice(1, -1),
        marks: [{ type: 'code' }],
      });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return nodes;
}

function makeParagraph(text: string, parseMarkdown: boolean): TipTapNode {
  const trimmed = text.trimEnd();
  if (!trimmed) {
    return { type: 'paragraph' };
  }
  const content = parseMarkdown
    ? parseInlineMarkdown(trimmed)
    : [{ type: 'text', text: trimmed }];
  return content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' };
}

/**
 * Converts plain text (.txt) into a TipTap JSON document.
 */
export function convertTxtToTipTap(rawText: string): TipTapNode {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  if (lines.length === 0 || (lines.length === 1 && lines[0].trim() === '')) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }

  const content: TipTapNode[] = lines.map((line) => makeParagraph(line, false));
  return { type: 'doc', content };
}

/**
 * Converts Markdown (.md) into a structured TipTap JSON document.
 */
export function convertMarkdownToTipTap(rawMarkdown: string): TipTapNode {
  const normalized = rawMarkdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const content: TipTapNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i++;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      content.push({
        type: 'codeBlock',
        content: codeLines.length > 0 ? [{ type: 'text', text: codeLines.join('\n') }] : [],
      });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      content.push({ type: 'horizontalRule' });
      i++;
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 3);
      const inline = parseInlineMarkdown(headingMatch[2].trim());
      content.push({
        type: 'heading',
        attrs: { level },
        content: inline,
      });
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: TipTapNode[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        const quoteText = lines[i].trim().slice(2);
        quoteLines.push(makeParagraph(quoteText, true));
        i++;
      }
      content.push({
        type: 'blockquote',
        content: quoteLines,
      });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push({
          type: 'listItem',
          content: [makeParagraph(itemText, true)],
        });
        i++;
      }
      content.push({
        type: 'bulletList',
        content: items,
      });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: TipTapNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push({
          type: 'listItem',
          content: [makeParagraph(itemText, true)],
        });
        i++;
      }
      content.push({
        type: 'orderedList',
        content: items,
      });
      continue;
    }

    content.push(makeParagraph(trimmed, true));
    i++;
  }

  if (content.length === 0) {
    content.push({ type: 'paragraph' });
  }

  return { type: 'doc', content };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function extractInlineHtmlNodes(
  nodes: HtmlNode[],
  activeMarks: Array<{ type: string; attrs?: Record<string, unknown> }> = []
): TipTapNode[] {
  const result: TipTapNode[] = [];

  for (const node of nodes) {
    if (node.nodeType === NodeType.TEXT_NODE) {
      const decoded = decodeHtmlEntities(node.rawText);
      if (decoded.replace(/\s+/g, ' ') !== ' ' || activeMarks.length > 0) {
        const text = decoded.replace(/\r?\n/g, ' ');
        if (text.length > 0) {
          result.push({
            type: 'text',
            text,
            ...(activeMarks.length > 0 ? { marks: [...activeMarks] } : {}),
          });
        }
      }
      continue;
    }

    if (node.nodeType !== NodeType.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = (el.tagName || '').toLowerCase();

    if (tag === 'br') {
      result.push({ type: 'hardBreak' });
      continue;
    }

    const nextMarks = [...activeMarks];
    if (tag === 'strong' || tag === 'b') nextMarks.push({ type: 'bold' });
    else if (tag === 'em' || tag === 'i') nextMarks.push({ type: 'italic' });
    else if (tag === 'u') nextMarks.push({ type: 'underline' });
    else if (tag === 'code') nextMarks.push({ type: 'code' });
    else if (tag === 's' || tag === 'del' || tag === 'strike') nextMarks.push({ type: 'strike' });

    result.push(...extractInlineHtmlNodes(el.childNodes, nextMarks));
  }

  return result;
}

function extractTextAlignAttr(el: HTMLElement): Record<string, unknown> | undefined {
  const style = el.getAttribute('style') || '';
  const match = /text-align\s*:\s*(left|center|right|justify)/i.exec(style);
  if (!match) return undefined;
  return { textAlign: match[1].toLowerCase() };
}

function convertHtmlElementToBlocks(el: HTMLElement): TipTapNode[] {
  const tag = (el.tagName || '').toLowerCase();
  const alignAttrs = extractTextAlignAttr(el);

  if (tag === 'script' || tag === 'style' || tag === 'head' || tag === 'meta' || tag === 'title') {
    return [];
  }

  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
    const level = Math.min(Number(tag.slice(1)), 3);
    const inline = extractInlineHtmlNodes(el.childNodes);
    return [
      {
        type: 'heading',
        attrs: { level, ...(alignAttrs || {}) },
        ...(inline.length > 0 ? { content: inline } : {}),
      },
    ];
  }

  if (tag === 'p') {
    const inline = extractInlineHtmlNodes(el.childNodes);
    return [
      {
        type: 'paragraph',
        ...(alignAttrs ? { attrs: alignAttrs } : {}),
        ...(inline.length > 0 ? { content: inline } : {}),
      },
    ];
  }

  if (tag === 'hr') {
    return [{ type: 'horizontalRule' }];
  }

  if (tag === 'pre') {
    const text = decodeHtmlEntities(el.textContent || '');
    return [
      {
        type: 'codeBlock',
        content: text ? [{ type: 'text', text }] : [],
      },
    ];
  }

  if (tag === 'blockquote') {
    const blocks: TipTapNode[] = [];
    for (const child of el.childNodes) {
      if (child.nodeType === NodeType.ELEMENT_NODE) {
        blocks.push(...convertHtmlElementToBlocks(child as HTMLElement));
      } else if (child.nodeType === NodeType.TEXT_NODE && child.rawText.trim()) {
        blocks.push(makeParagraph(decodeHtmlEntities(child.rawText.trim()), false));
      }
    }
    return [
      {
        type: 'blockquote',
        content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
      },
    ];
  }

  if (tag === 'ul' || tag === 'ol') {
    const listType = tag === 'ol' ? 'orderedList' : 'bulletList';
    const items: TipTapNode[] = [];

    for (const child of el.childNodes) {
      if (child.nodeType !== NodeType.ELEMENT_NODE) continue;
      const liEl = child as HTMLElement;
      if ((liEl.tagName || '').toLowerCase() !== 'li') continue;

      const inline = extractInlineHtmlNodes(liEl.childNodes);
      items.push({
        type: 'listItem',
        content: [inline.length > 0 ? { type: 'paragraph', content: inline } : { type: 'paragraph' }],
      });
    }

    if (items.length === 0) return [];
    return [{ type: listType, content: items }];
  }

  // Container elements like body, div, main, section, article, table
  const hasBlockChildren = el.childNodes.some((child) => {
    if (child.nodeType !== NodeType.ELEMENT_NODE) return false;
    const childTag = ((child as HTMLElement).tagName || '').toLowerCase();
    return ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'blockquote', 'pre', 'div', 'section', 'article', 'hr', 'table', 'tr'].includes(childTag);
  });

  if (hasBlockChildren) {
    const blocks: TipTapNode[] = [];
    for (const child of el.childNodes) {
      if (child.nodeType === NodeType.ELEMENT_NODE) {
        blocks.push(...convertHtmlElementToBlocks(child as HTMLElement));
      } else if (child.nodeType === NodeType.TEXT_NODE && child.rawText.trim()) {
        blocks.push(makeParagraph(decodeHtmlEntities(child.rawText.trim()), false));
      }
    }
    return blocks;
  }

  const inline = extractInlineHtmlNodes(el.childNodes);
  if (inline.length === 0) return [];
  return [
    {
      type: 'paragraph',
      ...(alignAttrs ? { attrs: alignAttrs } : {}),
      content: inline,
    },
  ];
}

/**
 * Converts HTML (.html / .htm) into a structured TipTap JSON document.
 */
export function convertHtmlToTipTap(rawHtml: string): TipTapNode {
  const root = parseHtml(rawHtml);
  const body = root.querySelector('body') || root;

  const blocks: TipTapNode[] = [];
  for (const child of body.childNodes) {
    if (child.nodeType === NodeType.ELEMENT_NODE) {
      blocks.push(...convertHtmlElementToBlocks(child as HTMLElement));
    } else if (child.nodeType === NodeType.TEXT_NODE && child.rawText.trim()) {
      blocks.push(makeParagraph(decodeHtmlEntities(child.rawText.trim()), false));
    }
  }

  return {
    type: 'doc',
    content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
  };
}

/**
 * Converts DOCX (.docx) buffer into TipTap JSON using mammoth -> HTML -> TipTap.
 */
export async function convertDocxToTipTap(buffer: Buffer): Promise<TipTapNode> {
  try {
    const result = await mammoth.convertToHtml({ buffer });
    return convertHtmlToTipTap(result.value);
  } catch {
    throw new AppError(
      400,
      'Could not parse .docx file. Please ensure it is a valid Word document.',
      'INVALID_DOCX_FILE'
    );
  }
}

/**
 * Converts PDF (.pdf) buffer into TipTap JSON by extracting document text.
 */
export async function convertPdfToTipTap(buffer: Buffer): Promise<TipTapNode> {
  // Lazy-load pdf-parse so serverless cold starts don't crash when @napi-rs/canvas is unavailable
  if (typeof (globalThis as Record<string, unknown>).DOMMatrix === 'undefined') {
    (globalThis as Record<string, unknown>).DOMMatrix = class DOMMatrix {};
  }
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: buffer });
  try {
    const parsed = await parser.getText();
    const text = (parsed.text || '').trim();
    if (!text) {
      return EMPTY_TIPTAP_DOC;
    }
    return convertTxtToTipTap(text);
  } catch {
    throw new AppError(
      400,
      'Could not extract text from .pdf file. Please ensure it is a valid PDF.',
      'INVALID_PDF_FILE'
    );
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

/**
 * Converts JSON (.json) into TipTap JSON. If it matches TipTap's doc schema,
 * preserves the structured document; otherwise formats JSON inside a code block.
 */
export function convertJsonToTipTap(rawJson: string): TipTapNode {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new AppError(400, 'Invalid JSON file content.', 'INVALID_JSON_FILE');
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (obj.type === 'doc' && Array.isArray(obj.content)) {
      return obj as unknown as TipTapNode;
    }
    if (
      obj.content &&
      typeof obj.content === 'object' &&
      (obj.content as Record<string, unknown>).type === 'doc' &&
      Array.isArray((obj.content as Record<string, unknown>).content)
    ) {
      return obj.content as unknown as TipTapNode;
    }
  }

  return {
    type: 'doc',
    content: [
      {
        type: 'codeBlock',
        content: [{ type: 'text', text: JSON.stringify(parsed, null, 2) }],
      },
    ],
  };
}

/**
 * Converts CSV (.csv) rows into readable structured TipTap paragraphs / bullet list.
 */
export function convertCsvToTipTap(rawCsv: string): TipTapNode {
  const lines = rawCsv
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }

  const [header, ...rows] = lines;
  const content: TipTapNode[] = [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: header }],
    },
  ];

  if (rows.length > 0) {
    content.push({
      type: 'bulletList',
      content: rows.map((row) => ({
        type: 'listItem',
        content: [makeParagraph(row, false)],
      })),
    });
  }

  return { type: 'doc', content };
}

/**
 * Dispatches uploaded file buffer to the matching format parser.
 */
export async function parseFileToTipTap(buffer: Buffer, originalName: string): Promise<TipTapNode> {
  const ext = path.extname(originalName).toLowerCase();

  switch (ext) {
    case '.txt':
      return convertTxtToTipTap(buffer.toString('utf-8'));
    case '.md':
    case '.markdown':
      return convertMarkdownToTipTap(buffer.toString('utf-8'));
    case '.html':
    case '.htm':
      return convertHtmlToTipTap(buffer.toString('utf-8'));
    case '.docx':
      return convertDocxToTipTap(buffer);
    case '.pdf':
      return convertPdfToTipTap(buffer);
    case '.json':
      return convertJsonToTipTap(buffer.toString('utf-8'));
    case '.csv':
      return convertCsvToTipTap(buffer.toString('utf-8'));
    default:
      throw new AppError(
        400,
        'Unsupported file format. Supported formats: .txt, .md, .html, .docx, .pdf, .json, and .csv.',
        'UNSUPPORTED_FILE_TYPE'
      );
  }
}
