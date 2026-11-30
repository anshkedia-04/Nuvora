import { describe, expect, it } from 'vitest';
import {
  serializeTipTapToHtml,
  serializeTipTapToMarkdown,
  serializeTipTapToPlainText,
} from '../utils/exportDocument';
import { TipTapDocument } from '../types';

const sampleDoc: TipTapDocument = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Roadmap' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Ship ' },
        { type: 'text', text: 'fast', marks: [{ type: 'bold' }] },
      ],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Item A' }] }],
        },
      ],
    },
  ],
};

describe('exportDocument serializers', () => {
  it('serializes TipTap JSON to Markdown, Plain Text, and HTML', () => {
    const md = serializeTipTapToMarkdown(sampleDoc);
    expect(md).toContain('# Roadmap');
    expect(md).toContain('Ship **fast**');
    expect(md).toContain('- Item A');

    const txt = serializeTipTapToPlainText(sampleDoc);
    expect(txt).toContain('Roadmap');
    expect(txt).toContain('Ship fast');
    expect(txt).toContain('• Item A');

    const html = serializeTipTapToHtml('Roadmap Doc', sampleDoc);
    expect(html).toContain('<title>Roadmap Doc</title>');
    expect(html).toContain('<h1>Roadmap</h1>');
    expect(html).toContain('<strong>fast</strong>');
    expect(html).toContain('<ul><li>Item A</li></ul>');
  });
});
