import { TipTapDocument, TipTapNode } from '../types';

function collectText(node: TipTapNode, chunks: string[]): void {
  if (node.text) {
    chunks.push(node.text);
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      collectText(child, chunks);
    }
    if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem') {
      chunks.push(' ');
    }
  }
}

export function extractDocumentPreview(content?: TipTapDocument, maxLength = 110): string {
  if (!content || !Array.isArray(content.content)) {
    return 'Empty document';
  }

  const chunks: string[] = [];
  for (const node of content.content) {
    collectText(node, chunks);
    if (chunks.join('').length >= maxLength) break;
  }

  const cleaned = chunks.join('').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Empty document';
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1)}…` : cleaned;
}
