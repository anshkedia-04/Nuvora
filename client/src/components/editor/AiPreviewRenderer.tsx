import { Fragment } from 'react';
import { TipTapDocument, TipTapNode } from '../../types';

interface AiPreviewRendererProps {
  doc: TipTapDocument;
}

function renderInlineNodes(nodes?: TipTapNode[]) {
  if (!nodes || nodes.length === 0) return null;

  return nodes.map((node, index) => {
    if (node.type === 'hardBreak') {
      return <br key={index} />;
    }
    if (node.type !== 'text' || !node.text) {
      return null;
    }

    let content: React.ReactNode = node.text;
    for (const mark of node.marks || []) {
      if (mark.type === 'bold') content = <strong>{content}</strong>;
      else if (mark.type === 'italic') content = <em>{content}</em>;
      else if (mark.type === 'underline') content = <u>{content}</u>;
      else if (mark.type === 'code') {
        content = (
          <code className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[11px]">
            {content}
          </code>
        );
      }
    }

    return <Fragment key={index}>{content}</Fragment>;
  });
}

/**
 * Safely renders structured TipTap JSON as React elements without raw HTML injection.
 */
export function AiPreviewRenderer({ doc }: AiPreviewRendererProps) {
  return (
    <div className="space-y-2.5 text-xs leading-relaxed text-slate-700">
      {(doc.content || []).map((node, idx) => {
        if (node.type === 'heading') {
          const level = Number(node.attrs?.level || 2);
          if (level === 1) {
            return (
              <h3 key={idx} className="text-sm font-bold text-slate-900">
                {renderInlineNodes(node.content)}
              </h3>
            );
          }
          return (
            <h4 key={idx} className="text-xs font-semibold text-slate-900">
              {renderInlineNodes(node.content)}
            </h4>
          );
        }

        if (node.type === 'bulletList') {
          return (
            <ul key={idx} className="list-disc space-y-1 pl-4">
              {(node.content || []).map((item, itemIdx) => (
                <li key={itemIdx}>
                  {(item.content || []).map((child, childIdx) => (
                    <span key={childIdx}>{renderInlineNodes(child.content)}</span>
                  ))}
                </li>
              ))}
            </ul>
          );
        }

        if (node.type === 'orderedList') {
          return (
            <ol key={idx} className="list-decimal space-y-1 pl-4">
              {(node.content || []).map((item, itemIdx) => (
                <li key={itemIdx}>
                  {(item.content || []).map((child, childIdx) => (
                    <span key={childIdx}>{renderInlineNodes(child.content)}</span>
                  ))}
                </li>
              ))}
            </ol>
          );
        }

        if (node.type === 'blockquote') {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-slate-300 pl-2.5 italic text-slate-600"
            >
              {(node.content || []).map((child, childIdx) => (
                <p key={childIdx}>{renderInlineNodes(child.content)}</p>
              ))}
            </blockquote>
          );
        }

        return <p key={idx}>{renderInlineNodes(node.content)}</p>;
      })}
    </div>
  );
}
