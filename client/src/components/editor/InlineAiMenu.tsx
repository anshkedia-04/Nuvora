import { useState } from 'react';
import { BubbleMenu, Editor } from '@tiptap/react';
import {
  Sparkles,
  Check,
  Copy,
  RefreshCw,
  X,
  Loader2,
  ArrowDownToLine,
} from 'lucide-react';
import { toast } from 'sonner';
import { aiService } from '../../services/aiService';
import { getApiErrorMessage } from '../../services/api';
import { AiGenerationResult, InlineTransformMode, TipTapDocument } from '../../types';
import { AiPreviewRenderer } from './AiPreviewRenderer';

interface InlineAiMenuProps {
  editor: Editor | null;
  documentId: string;
  canEdit: boolean;
  onReplaceSelection: (doc: TipTapDocument) => void;
  onInsertBelow: (doc: TipTapDocument, selectionEnd: number) => void;
}

type InlineAction = InlineTransformMode | 'fix-grammar';

const INLINE_ACTIONS: Array<{ id: InlineAction; label: string }> = [
  { id: 'improve', label: 'Improve' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'shorten', label: 'Shorten' },
  { id: 'expand', label: 'Expand' },
  { id: 'simplify', label: 'Simplify' },
  { id: 'fix-grammar', label: 'Fix Grammar' },
];

export function InlineAiMenu({
  editor,
  documentId,
  canEdit,
  onReplaceSelection,
  onInsertBelow,
}: InlineAiMenuProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [lastAction, setLastAction] = useState<InlineAction | null>(null);
  const [preview, setPreview] = useState<AiGenerationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [capturedRange, setCapturedRange] = useState<{ from: number; to: number; text: string } | null>(
    null
  );

  if (!editor || !canEdit) return null;

  const runAction = async (action: InlineAction, overrideText?: string) => {
    const { from, to } = editor.state.selection;
    const selectedText =
      overrideText ?? editor.state.doc.textBetween(from, to, '\n').trim();

    if (!selectedText) {
      toast.error('Please select some text first');
      return;
    }

    if (!overrideText) {
      setCapturedRange({ from, to, text: selectedText });
    }

    setLastAction(action);
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const result =
        action === 'fix-grammar'
          ? await aiService.fixGrammar({ documentId, text: selectedText })
          : await aiService.improve({ documentId, text: selectedText, mode: action });
      setPreview(result);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'AI request failed'));
    } finally {
      setIsLoading(false);
    }
  };

  const resetMenu = () => {
    setPreview(null);
    setErrorMsg(null);
    setLastAction(null);
    setCapturedRange(null);
  };

  return (
    <BubbleMenu
      editor={editor}
      tippyOptions={{
        duration: 150,
        maxWidth: 560,
        placement: 'bottom-start',
        onHidden: () => {
          if (!isLoading) {
            resetMenu();
          }
        },
      }}
      shouldShow={({ editor: instance, from, to }) => {
        if (!canEdit) return false;
        if (preview || isLoading || errorMsg) return true;
        if (from === to) return false;
        const text = instance.state.doc.textBetween(from, to, ' ').trim();
        return text.length >= 2;
      }}
    >
      <div className="no-print rounded-xl border border-slate-200 bg-white shadow-lg">
        {/* Quick Inline Actions Bar */}
        <div className="flex flex-wrap items-center gap-1 p-1.5">
          <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-blue-600">
            <Sparkles className="h-3.5 w-3.5" />
            AI
          </span>
          {INLINE_ACTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isLoading}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void runAction(item.id)}
              className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                lastAction === item.id
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } disabled:opacity-50`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
            <span>Generating with Groq...</span>
          </div>
        )}

        {/* Error State */}
        {errorMsg && !isLoading && (
          <div className="border-t border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
            <div className="flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={resetMenu}
                className="rounded p-0.5 text-red-500 hover:bg-red-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Preview Output */}
        {preview && !isLoading && (
          <div className="max-w-md border-t border-slate-100 p-3">
            <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5">
              <AiPreviewRenderer doc={preview.tiptapDoc} />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onReplaceSelection(preview.tiptapDoc);
                    resetMenu();
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Check className="h-3 w-3" />
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const endPos = capturedRange?.to ?? editor.state.selection.to;
                    onInsertBelow(preview.tiptapDoc, endPos);
                    resetMenu();
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowDownToLine className="h-3 w-3" />
                  Insert Below
                </button>
              </div>

              <div className="flex items-center gap-1">
                {lastAction && (
                  <button
                    type="button"
                    onClick={() => void runAction(lastAction, capturedRange?.text)}
                    title="Regenerate"
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(preview.text);
                    toast.success('Copied to clipboard');
                  }}
                  title="Copy"
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={resetMenu}
                  title="Dismiss"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </BubbleMenu>
  );
}
