import { useEffect, useState } from 'react';
import {
  Sparkles,
  X,
  PenLine,
  Wand2,
  FileText,
  FastForward,
  MessageSquare,
  SlidersHorizontal,
  Loader2,
  Copy,
  RefreshCw,
  PlusCircle,
  Replace,
  Send,
  AlertCircle,
  Lightbulb,
  CheckCheck,
  Heading,
} from 'lucide-react';
import { toast } from 'sonner';
import { aiService } from '../../services/aiService';
import { getApiErrorMessage } from '../../services/api';
import {
  AiChatMessage,
  AiGenerationResult,
  SummaryStyle,
  TipTapDocument,
  ToneOption,
} from '../../types';
import { AiPreviewRenderer } from './AiPreviewRenderer';

export type AiPanelTab =
  | 'write'
  | 'improve'
  | 'summarize'
  | 'continue'
  | 'ask'
  | 'custom';

interface AiAssistantPanelProps {
  isOpen: boolean;
  initialTab?: AiPanelTab;
  documentId: string;
  documentTitle: string;
  selectedText: string;
  canEdit: boolean;
  canManage: boolean;
  onBeforeDocumentContextAi?: () => Promise<void>;
  onClose: () => void;
  onInsertIntoDocument: (doc: TipTapDocument) => void;
  onReplaceSelection: (doc: TipTapDocument) => void;
  onApplyTitle?: (newTitle: string) => Promise<void>;
}

const TABS: Array<{
  id: AiPanelTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'write', label: 'Write', icon: PenLine },
  { id: 'improve', label: 'Improve', icon: Wand2 },
  { id: 'summarize', label: 'Summarize', icon: FileText },
  { id: 'continue', label: 'Continue', icon: FastForward },
  { id: 'ask', label: 'Ask AI', icon: MessageSquare },
  { id: 'custom', label: 'Custom', icon: SlidersHorizontal },
];

const TONE_OPTIONS: Array<{ value: ToneOption; label: string }> = [
  { value: 'professional', label: 'Professional' },
  { value: 'formal', label: 'Formal' },
  { value: 'casual', label: 'Casual' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'persuasive', label: 'Persuasive' },
  { value: 'academic', label: 'Academic' },
  { value: 'concise', label: 'Concise' },
];

const ASK_SUGGESTIONS = [
  'What is this document about?',
  'What are the key points?',
  'Extract all action items',
  'What are the major risks mentioned?',
  'Suggest improvements to this document',
];

const CUSTOM_EXAMPLES = [
  'Convert this into a professional email',
  'Turn this content into meeting minutes',
  'Create a project timeline from this document',
  'Convert these notes into a structured report',
];

export function AiAssistantPanel({
  isOpen,
  initialTab,
  documentId,
  documentTitle,
  selectedText,
  canEdit,
  canManage,
  onBeforeDocumentContextAi,
  onClose,
  onInsertIntoDocument,
  onReplaceSelection,
  onApplyTitle,
}: AiAssistantPanelProps) {
  const [activeTab, setActiveTab] = useState<AiPanelTab>(initialTab || (canEdit ? 'write' : 'ask'));

  // Write / Ideas state
  const [writeMode, setWriteMode] = useState<'write' | 'ideas'>('write');
  const [writePrompt, setWritePrompt] = useState('');
  const [suggestedTitle, setSuggestedTitle] = useState<string | null>(null);
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);

  // Improve / Grammar / Tone state
  const [improveInput, setImproveInput] = useState('');
  const [selectedTone, setSelectedTone] = useState<ToneOption>('professional');

  // Summarize state
  const [summaryStyle, setSummaryStyle] = useState<SummaryStyle>('short');
  const [summaryUseSelection, setSummaryUseSelection] = useState(false);

  // Continue state
  const [continueDirection, setContinueDirection] = useState('');

  // Custom prompt state
  const [customPrompt, setCustomPrompt] = useState('');
  const [includeDocContext, setIncludeDocContext] = useState(true);

  // Ask AI chat state
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<AiChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Shared generation preview state
  const [isGenerating, setIsGenerating] = useState(false);
  const [preview, setPreview] = useState<AiGenerationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastRunner, setLastRunner] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (selectedText.trim()) {
      setImproveInput(selectedText.trim());
    }
  }, [selectedText]);

  if (!isOpen) return null;

  const runGeneration = async (task: () => Promise<AiGenerationResult>) => {
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      if (onBeforeDocumentContextAi) {
        await onBeforeDocumentContextAi();
      }
      const result = await task();
      setPreview(result);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'AI request failed. Please try again.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleWriteSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!writePrompt.trim()) {
      setErrorMsg('Please describe what you would like to write or brainstorm.');
      return;
    }
    const runner = async () => {
      await runGeneration(() =>
        aiService.write({
          documentId,
          prompt: writePrompt.trim(),
          mode: writeMode,
          selectedText: selectedText.trim() || undefined,
          includeDocumentContext: true,
        })
      );
    };
    setLastRunner(() => runner);
    await runner();
  };

  const handleGenerateTitle = async () => {
    setIsGeneratingTitle(true);
    setErrorMsg(null);
    try {
      if (onBeforeDocumentContextAi) {
        await onBeforeDocumentContextAi();
      }
      const res = await aiService.generateTitle({ documentId });
      setSuggestedTitle(res.title);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to generate title'));
    } finally {
      setIsGeneratingTitle(false);
    }
  };

  const handleImproveAction = async (kind: 'improve' | 'grammar' | 'tone') => {
    const sourceText = improveInput.trim() || selectedText.trim();
    if (!sourceText) {
      setErrorMsg('Select text in the editor or paste text above first.');
      return;
    }

    const runner = async () => {
      await runGeneration(() => {
        if (kind === 'grammar') {
          return aiService.fixGrammar({ documentId, text: sourceText });
        }
        if (kind === 'tone') {
          return aiService.changeTone({ documentId, text: sourceText, tone: selectedTone });
        }
        return aiService.improve({ documentId, text: sourceText, mode: 'improve' });
      });
    };
    setLastRunner(() => runner);
    await runner();
  };

  const handleSummarize = async () => {
    const runner = async () => {
      await runGeneration(() =>
        aiService.summarize({
          documentId,
          text: summaryUseSelection && selectedText.trim() ? selectedText.trim() : undefined,
          style: summaryStyle,
        })
      );
    };
    setLastRunner(() => runner);
    await runner();
  };

  const handleContinue = async () => {
    const runner = async () => {
      await runGeneration(() =>
        aiService.continueWriting({
          documentId,
          text: selectedText.trim() || undefined,
          instruction: continueDirection.trim() || undefined,
        })
      );
    };
    setLastRunner(() => runner);
    await runner();
  };

  const handleCustomSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!customPrompt.trim()) {
      setErrorMsg('Please enter a custom instruction.');
      return;
    }
    const runner = async () => {
      await runGeneration(() =>
        aiService.write({
          documentId,
          prompt: customPrompt.trim(),
          mode: 'custom',
          selectedText: selectedText.trim() || undefined,
          includeDocumentContext: includeDocContext,
        })
      );
    };
    setLastRunner(() => runner);
    await runner();
  };

  const handleAskSubmit = async (questionOverride?: string) => {
    const q = (questionOverride ?? chatQuestion).trim();
    if (!q) {
      setErrorMsg('Please enter a question about this document.');
      return;
    }

    const userMessage: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: q,
    };

    const nextHistory = [...chatHistory, userMessage];
    setChatHistory(nextHistory);
    if (!questionOverride) setChatQuestion('');
    setIsChatLoading(true);
    setErrorMsg(null);

    try {
      if (onBeforeDocumentContextAi) {
        await onBeforeDocumentContextAi();
      }
      const res = await aiService.askDocument({
        documentId,
        question: q,
        history: chatHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      setChatHistory((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
        },
      ]);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Failed to get an answer from Groq AI'));
    } finally {
      setIsChatLoading(false);
    }
  };

  return (
    <aside
      aria-label="AI Writing Assistant"
      className="no-print fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-slate-200 bg-white shadow-xl sm:w-[370px] md:static md:z-auto md:sticky md:top-[98px] md:h-[calc(100vh-98px)] md:w-[360px] md:shrink-0 md:shadow-none lg:w-[410px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5EFE0] text-[#141517]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#141517]">AI Writing Assistant</h2>
            <p className="text-[11px] text-slate-500">Powered by Groq</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close AI Assistant"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Section Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-slate-50/80 p-2 sm:grid-cols-6">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setErrorMsg(null);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-white text-blue-700 shadow-xs ring-1 ring-slate-200'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {!canEdit && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            View-only mode: You can ask questions and generate previews, but cannot modify this
            document.
          </div>
        )}

        {/* 1. WRITE / IDEAS TAB */}
        {activeTab === 'write' && (
          <div className="space-y-4">
            <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setWriteMode('write')}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  writeMode === 'write'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                AI Write
              </button>
              <button
                type="button"
                onClick={() => setWriteMode('ideas')}
                className={`inline-flex flex-1 items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  writeMode === 'ideas'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                Generate Ideas
              </button>
            </div>

            <form onSubmit={handleWriteSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {writeMode === 'write'
                    ? 'Describe what you want to write'
                    : 'Enter a topic to brainstorm'}
                </label>
                <textarea
                  rows={4}
                  value={writePrompt}
                  onChange={(e) => setWritePrompt(e.target.value)}
                  placeholder={
                    writeMode === 'write'
                      ? 'e.g. Write a professional project proposal for a healthcare management application.'
                      : 'e.g. Q3 product launch blog post ideas, headings, and key talking points.'
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <button
                type="submit"
                disabled={isGenerating}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    {writeMode === 'write' ? 'Generate Draft' : 'Generate Ideas'}
                  </>
                )}
              </button>
            </form>

            {canManage && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">Need a better title?</span>
                  <button
                    type="button"
                    disabled={isGeneratingTitle}
                    onClick={() => void handleGenerateTitle()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {isGeneratingTitle ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Heading className="h-3 w-3 text-blue-600" />
                    )}
                    Suggest Title
                  </button>
                </div>

                {suggestedTitle && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-blue-200 bg-white px-2.5 py-2">
                    <span className="truncate text-xs font-medium text-slate-800">
                      {suggestedTitle}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (onApplyTitle) {
                          await onApplyTitle(suggestedTitle);
                          setSuggestedTitle(null);
                        }
                      }}
                      className="shrink-0 rounded bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. IMPROVE / GRAMMAR / TONE TAB */}
        {activeTab === 'improve' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Selected or pasted text
                </label>
                {selectedText.trim() && (
                  <span className="text-[11px] text-blue-600">Synced with selection</span>
                )}
              </div>
              <textarea
                rows={4}
                value={improveInput}
                onChange={(e) => setImproveInput(e.target.value)}
                placeholder="Select text in the editor or paste a paragraph here..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleImproveAction('improve')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Improve Writing
              </button>
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleImproveAction('grammar')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                Fix Grammar
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <label className="block text-xs font-medium text-slate-700">Change Tone</label>
              <div className="mt-2 flex gap-2">
                <select
                  value={selectedTone}
                  onChange={(e) => setSelectedTone(e.target.value as ToneOption)}
                  aria-label="Tone selector"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {TONE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleImproveAction('tone')}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Apply Tone
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. SUMMARIZE TAB */}
        {activeTab === 'summarize' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Summary Style</label>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'short', label: 'Short' },
                    { id: 'detailed', label: 'Detailed' },
                    { id: 'bullet', label: 'Bullets' },
                  ] as const
                ).map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setSummaryStyle(style.id)}
                    className={`rounded-lg border py-2 text-xs font-medium transition-colors ${
                      summaryStyle === style.id
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedText.trim() && (
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={summaryUseSelection}
                  onChange={(e) => setSummaryUseSelection(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Summarize selected text only
              </label>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleSummarize()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Summarizing...
                </>
              ) : (
                <>
                  <FileText className="h-3.5 w-3.5" />
                  Summarize {summaryUseSelection && selectedText.trim() ? 'Selection' : 'Document'}
                </>
              )}
            </button>
          </div>
        )}

        {/* 4. CONTINUE WRITING TAB */}
        {activeTab === 'continue' && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-500">
              AI will read{' '}
              {selectedText.trim() ? 'your selected paragraph' : 'your current document'} and
              continue writing in the same style and tone.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Optional direction
              </label>
              <textarea
                rows={3}
                value={continueDirection}
                onChange={(e) => setContinueDirection(e.target.value)}
                placeholder="e.g. Add a section on implementation timeline and milestones..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleContinue()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Writing continuation...
                </>
              ) : (
                <>
                  <FastForward className="h-3.5 w-3.5" />
                  Continue Writing
                </>
              )}
            </button>
          </div>
        )}

        {/* 5. ASK AI DOCUMENT CHAT TAB */}
        {activeTab === 'ask' && (
          <div className="flex h-full flex-col space-y-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600">
              Asking about: <span className="font-semibold text-slate-800">{documentTitle}</span>
            </div>

            {chatHistory.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">Suggested questions</p>
                <div className="flex flex-wrap gap-1.5">
                  {ASK_SUGGESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isChatLoading}
                      onClick={() => void handleAskSubmit(q)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {chatHistory.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'ml-6 bg-blue-600 text-white'
                        : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.role === 'assistant' && (
                      <div className="mt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(msg.content);
                            toast.success('Copied answer');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {isChatLoading && (
                  <div className="mr-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                    Analyzing document...
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskSubmit();
              }}
              className="mt-auto flex gap-2 pt-2"
            >
              <input
                type="text"
                value={chatQuestion}
                onChange={(e) => setChatQuestion(e.target.value)}
                placeholder="Ask a question about this document..."
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={isChatLoading || !chatQuestion.trim()}
                aria-label="Ask AI"
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* 6. CUSTOM PROMPT TAB */}
        {activeTab === 'custom' && (
          <div className="space-y-4">
            <form onSubmit={handleCustomSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Custom AI Instruction
                </label>
                <textarea
                  rows={4}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="e.g. Turn these notes into meeting minutes with owners and next steps..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={includeDocContext}
                  onChange={(e) => setIncludeDocContext(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Use current document {selectedText.trim() ? 'and selection ' : ''}as context
              </label>

              <button
                type="submit"
                disabled={isGenerating}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Running prompt...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Run Custom Prompt
                  </>
                )}
              </button>
            </form>

            <div>
              <p className="text-[11px] font-medium text-slate-500">Examples</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CUSTOM_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setCustomPrompt(ex)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 hover:border-blue-300 hover:bg-blue-50/40"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{errorMsg}</span>
          </div>
        )}

        {/* Generated Preview Area (for Write, Improve, Summarize, Continue, Custom) */}
        {activeTab !== 'ask' && preview && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">Preview</span>
              {preview.usage && (
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                  {preview.usage.totalTokens} tokens
                </span>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
              <AiPreviewRenderer doc={preview.tiptapDoc} />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!canEdit}
                title={canEdit ? 'Insert into document' : 'Viewers cannot modify documents'}
                onClick={() => {
                  onInsertIntoDocument(preview.tiptapDoc);
                  toast.success('Inserted AI content into document');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Insert into Document
              </button>

              {selectedText.trim() && (
                <button
                  type="button"
                  disabled={!canEdit}
                  title={canEdit ? 'Replace selected text' : 'Viewers cannot modify documents'}
                  onClick={() => {
                    onReplaceSelection(preview.tiptapDoc);
                    toast.success('Replaced selected text');
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Replace className="h-3.5 w-3.5" />
                  Replace Selection
                </button>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {lastRunner && (
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void lastRunner()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Regenerate
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(preview.text);
                    toast.success('Copied to clipboard');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-200/70"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
