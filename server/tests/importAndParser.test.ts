import { describe, expect, it } from 'vitest';
import {
  convertCsvToTipTap,
  convertHtmlToTipTap,
  convertJsonToTipTap,
  convertMarkdownToTipTap,
  convertTxtToTipTap,
} from '../src/utils/tiptapParser';

describe('tiptapParser', () => {
  it('converts plain text lines into paragraph nodes', () => {
    const result = convertTxtToTipTap('Line one\n\nLine two');
    expect(result.type).toBe('doc');
    expect(result.content).toEqual([
      { type: 'paragraph', content: [{ type: 'text', text: 'Line one' }] },
      { type: 'paragraph' },
      { type: 'paragraph', content: [{ type: 'text', text: 'Line two' }] },
    ]);
  });

  it('converts markdown headings, lists, and inline marks into TipTap JSON', () => {
    const md = `# Title\n\n## Subtitle\n\n1. First **item**\n2. Second *item*`;
    const result = convertMarkdownToTipTap(md);
    expect(result.type).toBe('doc');
    expect(result.content?.[0]).toEqual({
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Title' }],
    });
    expect(result.content?.[1]).toEqual({
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Subtitle' }],
    });
    expect(result.content?.[2]?.type).toBe('orderedList');
  });

  it('converts HTML headings, formatting, and lists into TipTap JSON', () => {
    const html = `<h1>Hello</h1><p>This is <strong>bold</strong> and <u>underlined</u>.</p><ul><li>One</li><li>Two</li></ul>`;
    const result = convertHtmlToTipTap(html);
    expect(result.type).toBe('doc');
    expect(result.content?.[0]?.type).toBe('heading');
    expect(result.content?.[1]?.content).toContainEqual({
      type: 'text',
      text: 'bold',
      marks: [{ type: 'bold' }],
    });
    expect(result.content?.[2]?.type).toBe('bulletList');
  });

  it('converts arbitrary JSON into a codeBlock and CSV into heading + bulletList', () => {
    const jsonDoc = convertJsonToTipTap('{"hello": "world"}');
    expect(jsonDoc.content?.[0]?.type).toBe('codeBlock');

    const csvDoc = convertCsvToTipTap('ColA,ColB\n1,2\n3,4');
    expect(csvDoc.content?.[0]?.type).toBe('heading');
    expect(csvDoc.content?.[1]?.type).toBe('bulletList');
  });
});
