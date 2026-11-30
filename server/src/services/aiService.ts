import { z } from 'zod';
import { TipTapNode } from '../models/Document';
import { AppError } from '../utils/errors';
import { convertMarkdownToTipTap, parseInlineMarkdown } from '../utils/tiptapParser';
import {
  AI_WRITE_SYSTEM_PROMPT,
  buildChangeTonePrompt,
  CONTINUE_WRITING_SYSTEM_PROMPT,
  CUSTOM_PROMPT_SYSTEM_PROMPT,
  FIX_GRAMMAR_SYSTEM_PROMPT,
  GENERATE_IDEAS_SYSTEM_PROMPT,
  GENERATE_TITLE_SYSTEM_PROMPT,
  IMPROVE_WRITING_PROMPTS,
  InlineTransformMode,
  ToneOption,
} from '../prompts/writingPrompts';
import { buildSummarizePrompt, SummaryStyle } from '../prompts/summarizationPrompts';
import { DOCUMENT_CHAT_SYSTEM_PROMPT } from '../prompts/documentChatPrompts';
import { createGroqChatCompletion, GroqMessage, TokenUsage } from './groqService';

export const MAX_CONTEXT_CHARS = 16000;
export const MAX_INPUT_TEXT_CHARS = 8000;

const aiBlockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('heading'),
    level: z.number().int().min(1).max(3).optional(),
    text: z.string(),
  }),
  z.object({
    type: z.literal('paragraph'),
    text: z.string(),
  }),
  z.object({
    type: z.literal('bulletList'),
    items: z.array(z.string()).min(1),
  }),
  z.object({
    type: z.literal('orderedList'),
    items: z.array(z.string()).min(1),
  }),
]);

const structuredBlocksResponseSchema = z.object({
  blocks: z.array(aiBlockSchema).min(1),
});

const textResponseSchema = z.object({
  text: z.string().trim().min(1),
});

const titleResponseSchema = z.object({
  title: z.string().trim().min(1).max(160),
});

export interface StructuredAiResult {
  text: string;
  tiptapDoc: TipTapNode;
  model: string;
  usage: TokenUsage | null;
}

export interface TextAiResult {
  text: string;
  tiptapDoc: TipTapNode;
  model: string;
  usage: TokenUsage | null;
}

export interface TitleAiResult {
  title: string;
  model: string;
  usage: TokenUsage | null;
}

export interface ChatAiResult {
  answer: string;
  model: string;
  usage: TokenUsage | null;
}

/**
 * Strips potentially unsafe HTML-like angle brackets only if raw HTML tags appear,
 * keeping plain text clean and preventing script/HTML injection.
 */
function sanitizePlainText(input: string): string {
  return input.replace(/<\/?[a-z][^>]*>/gi, '').trim();
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[Document truncated for length]`;
}

/**
 * Extracts readable plain text from a TipTap JSON document for AI context.
 */
export function extractPlainTextFromTipTap(content?: TipTapNode | null): string {
  if (!content || !Array.isArray(content.content)) return '';

  const lines: string[] = [];

  const collectInline = (nodes?: TipTapNode[]): string => {
    if (!nodes) return '';
    return nodes
      .map((n) => {
        if (n.type === 'hardBreak') return '\n';
        return n.text || '';
      })
      .join('');
  };

  for (const node of content.content) {
    if (node.type === 'heading') {
      const level = Math.min(Math.max(Number(node.attrs?.level || 1), 1), 3);
      const text = collectInline(node.content).trim();
      if (text) lines.push(`${'#'.repeat(level)} ${text}`);
    } else if (node.type === 'paragraph') {
      const text = collectInline(node.content).trim();
      if (text) lines.push(text);
    } else if (node.type === 'bulletList') {
      for (const item of node.content || []) {
        const text = (item.content || []).map((c) => collectInline(c.content)).join(' ').trim();
        if (text) lines.push(`- ${text}`);
      }
    } else if (node.type === 'orderedList') {
      (node.content || []).forEach((item, idx) => {
        const text = (item.content || []).map((c) => collectInline(c.content)).join(' ').trim();
        if (text) lines.push(`${idx + 1}. ${text}`);
      });
    } else if (node.type === 'blockquote') {
      for (const child of node.content || []) {
        const text = collectInline(child.content).trim();
        if (text) lines.push(`> ${text}`);
      }
    } else if (node.type === 'codeBlock') {
      const text = collectInline(node.content).trim();
      if (text) lines.push(text);
    }
  }

  return truncateText(lines.join('\n\n'), MAX_CONTEXT_CHARS);
}

function convertAiBlocksToTipTap(blocks: z.infer<typeof aiBlockSchema>[]): {
  tiptapDoc: TipTapNode;
  plainText: string;
} {
  const tipTapNodes: TipTapNode[] = [];
  const textLines: string[] = [];

  for (const block of blocks) {
    if (block.type === 'heading') {
      const clean = sanitizePlainText(block.text);
      if (!clean) continue;
      const level = block.level ?? 2;
      tipTapNodes.push({
        type: 'heading',
        attrs: { level },
        content: parseInlineMarkdown(clean),
      });
      textLines.push(`${'#'.repeat(level)} ${clean}`);
    } else if (block.type === 'paragraph') {
      const clean = sanitizePlainText(block.text);
      if (!clean) continue;
      tipTapNodes.push({
        type: 'paragraph',
        content: parseInlineMarkdown(clean),
      });
      textLines.push(clean);
    } else if (block.type === 'bulletList') {
      const cleanItems = block.items.map(sanitizePlainText).filter(Boolean);
      if (cleanItems.length === 0) continue;
      tipTapNodes.push({
        type: 'bulletList',
        content: cleanItems.map((item) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(item) }],
        })),
      });
      cleanItems.forEach((item) => textLines.push(`• ${item}`));
    } else if (block.type === 'orderedList') {
      const cleanItems = block.items.map(sanitizePlainText).filter(Boolean);
      if (cleanItems.length === 0) continue;
      tipTapNodes.push({
        type: 'orderedList',
        content: cleanItems.map((item) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(item) }],
        })),
      });
      cleanItems.forEach((item, idx) => textLines.push(`${idx + 1}. ${item}`));
    }
  }

  if (tipTapNodes.length === 0) {
    throw new AppError(
      502,
      'AI returned empty content blocks. Please try refining your prompt.',
      'AI_MALFORMED_RESPONSE'
    );
  }

  return {
    tiptapDoc: { type: 'doc', content: tipTapNodes },
    plainText: textLines.join('\n\n'),
  };
}

function parseJsonSafe(raw: string): unknown {
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped);
}

function parseStructuredOutput(rawContent: string): {
  tiptapDoc: TipTapNode;
  plainText: string;
} {
  try {
    const parsedJson = parseJsonSafe(rawContent);
    const validated = structuredBlocksResponseSchema.safeParse(parsedJson);
    if (validated.success) {
      return convertAiBlocksToTipTap(validated.data.blocks);
    }
  } catch {
    // Fall back to safe Markdown conversion if model deviated from JSON
  }

  const sanitized = sanitizePlainText(rawContent);
  if (!sanitized) {
    throw new AppError(502, 'AI returned an unreadable response.', 'AI_MALFORMED_RESPONSE');
  }

  return {
    tiptapDoc: convertMarkdownToTipTap(sanitized),
    plainText: sanitized,
  };
}

function parseTextOutput(rawContent: string): {
  text: string;
  tiptapDoc: TipTapNode;
} {
  let cleanText = '';

  try {
    const parsedJson = parseJsonSafe(rawContent);
    const validated = textResponseSchema.safeParse(parsedJson);
    if (validated.success) {
      cleanText = sanitizePlainText(validated.data.text);
    }
  } catch {
    cleanText = sanitizePlainText(rawContent);
  }

  if (!cleanText) {
    throw new AppError(502, 'AI returned an empty text response.', 'AI_MALFORMED_RESPONSE');
  }

  return {
    text: cleanText,
    tiptapDoc: convertMarkdownToTipTap(cleanText),
  };
}

export async function generateContent(params: {
  prompt: string;
  mode?: 'write' | 'ideas' | 'custom';
  documentTitle?: string;
  documentText?: string;
  selectedText?: string;
}): Promise<StructuredAiResult> {
  const mode = params.mode ?? 'write';
  const systemPrompt =
    mode === 'ideas'
      ? GENERATE_IDEAS_SYSTEM_PROMPT
      : mode === 'custom'
        ? CUSTOM_PROMPT_SYSTEM_PROMPT
        : AI_WRITE_SYSTEM_PROMPT;

  const userParts: string[] = [];
  if (params.documentTitle) {
    userParts.push(`Document Title: ${params.documentTitle}`);
  }
  if (params.selectedText?.trim()) {
    userParts.push(`Selected Text:\n"""\n${truncateText(params.selectedText.trim(), MAX_INPUT_TEXT_CHARS)}\n"""`);
  }
  if (params.documentText?.trim()) {
    userParts.push(`Document Context:\n"""\n${truncateText(params.documentText.trim(), MAX_CONTEXT_CHARS)}\n"""`);
  }
  userParts.push(`Instruction:\n${params.prompt.trim()}`);

  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userParts.join('\n\n') },
    ],
    temperature: mode === 'ideas' ? 0.65 : 0.45,
    maxTokens: 1600,
    jsonMode: true,
  });

  const { tiptapDoc, plainText } = parseStructuredOutput(completion.content);
  return {
    text: plainText,
    tiptapDoc,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function improveText(params: {
  text: string;
  mode?: InlineTransformMode;
}): Promise<TextAiResult> {
  const mode = params.mode ?? 'improve';
  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: IMPROVE_WRITING_PROMPTS[mode] },
      { role: 'user', content: truncateText(params.text.trim(), MAX_INPUT_TEXT_CHARS) },
    ],
    temperature: 0.35,
    maxTokens: 1200,
    jsonMode: true,
  });

  const parsed = parseTextOutput(completion.content);
  return {
    ...parsed,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function continueWriting(params: {
  documentTitle?: string;
  contextText: string;
  instruction?: string;
}): Promise<StructuredAiResult> {
  const userParts: string[] = [];
  if (params.documentTitle) {
    userParts.push(`Document Title: ${params.documentTitle}`);
  }
  userParts.push(
    `Existing Content:\n"""\n${truncateText(params.contextText.trim(), MAX_CONTEXT_CHARS)}\n"""`
  );
  if (params.instruction?.trim()) {
    userParts.push(`Direction: ${params.instruction.trim()}`);
  } else {
    userParts.push('Continue writing the next logical section or paragraphs naturally.');
  }

  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: CONTINUE_WRITING_SYSTEM_PROMPT },
      { role: 'user', content: userParts.join('\n\n') },
    ],
    temperature: 0.5,
    maxTokens: 1200,
    jsonMode: true,
  });

  const { tiptapDoc, plainText } = parseStructuredOutput(completion.content);
  return {
    text: plainText,
    tiptapDoc,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function summarizeContent(params: {
  text: string;
  style: SummaryStyle;
  documentTitle?: string;
}): Promise<StructuredAiResult> {
  const userContent = params.documentTitle
    ? `Document Title: ${params.documentTitle}\n\nContent:\n${truncateText(params.text.trim(), MAX_CONTEXT_CHARS)}`
    : truncateText(params.text.trim(), MAX_CONTEXT_CHARS);

  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: buildSummarizePrompt(params.style) },
      { role: 'user', content: userContent },
    ],
    temperature: 0.25,
    maxTokens: 1200,
    jsonMode: true,
  });

  const { tiptapDoc, plainText } = parseStructuredOutput(completion.content);
  return {
    text: plainText,
    tiptapDoc,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function changeTone(params: {
  text: string;
  tone: ToneOption;
}): Promise<TextAiResult> {
  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: buildChangeTonePrompt(params.tone) },
      { role: 'user', content: truncateText(params.text.trim(), MAX_INPUT_TEXT_CHARS) },
    ],
    temperature: 0.35,
    maxTokens: 1200,
    jsonMode: true,
  });

  const parsed = parseTextOutput(completion.content);
  return {
    ...parsed,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function fixGrammar(params: { text: string }): Promise<TextAiResult> {
  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: FIX_GRAMMAR_SYSTEM_PROMPT },
      { role: 'user', content: truncateText(params.text.trim(), MAX_INPUT_TEXT_CHARS) },
    ],
    temperature: 0.1,
    maxTokens: 1200,
    jsonMode: true,
  });

  const parsed = parseTextOutput(completion.content);
  return {
    ...parsed,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function generateTitle(params: { text: string }): Promise<TitleAiResult> {
  const completion = await createGroqChatCompletion({
    messages: [
      { role: 'system', content: GENERATE_TITLE_SYSTEM_PROMPT },
      { role: 'user', content: truncateText(params.text.trim(), MAX_CONTEXT_CHARS) },
    ],
    temperature: 0.3,
    maxTokens: 400,
    jsonMode: true,
  });

  let title = '';
  try {
    const parsedJson = parseJsonSafe(completion.content);
    const validated = titleResponseSchema.safeParse(parsedJson);
    if (validated.success) {
      title = sanitizePlainText(validated.data.title).replace(/^["']|["']$/g, '');
    }
  } catch {
    title = sanitizePlainText(completion.content).slice(0, 120);
  }

  if (!title) {
    throw new AppError(502, 'AI could not generate a document title.', 'AI_MALFORMED_RESPONSE');
  }

  return {
    title,
    model: completion.model,
    usage: completion.usage,
  };
}

export async function askDocumentQuestions(params: {
  question: string;
  documentTitle: string;
  documentText: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<ChatAiResult> {
  const messages: GroqMessage[] = [
    { role: 'system', content: DOCUMENT_CHAT_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Document Title: ${params.documentTitle}\n\nDocument Content:\n"""\n${
        params.documentText.trim()
          ? truncateText(params.documentText.trim(), MAX_CONTEXT_CHARS)
          : '[This document is currently empty.]'
      }\n"""`,
    },
  ];

  if (params.history && params.history.length > 0) {
    for (const turn of params.history.slice(-6)) {
      messages.push({
        role: turn.role,
        content: truncateText(turn.content, 2000),
      });
    }
  }

  messages.push({
    role: 'user',
    content: params.question.trim(),
  });

  const completion = await createGroqChatCompletion({
    messages,
    temperature: 0.2,
    maxTokens: 1200,
    jsonMode: false,
  });

  return {
    answer: sanitizePlainText(completion.content),
    model: completion.model,
    usage: completion.usage,
  };
}
