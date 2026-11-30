import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle2,
  CloudAlert,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  Loader2,
  Lock,
  Printer,
  Share2,
  Sparkles,
} from 'lucide-react';
import { documentService } from '../services/documentService';
import { getApiErrorMessage } from '../services/api';
import { DocumentItem, SaveStatus, TipTapDocument } from '../types';
import { useAuthStore } from '../store/authStore';
import { Logo } from '../components/common/Logo';
import { UserAvatar } from '../components/common/UserAvatar';
import { EditorToolbar } from '../components/editor/EditorToolbar';
import { ShareModal } from '../components/sharing/ShareModal';
import { AiAssistantPanel } from '../components/editor/AiAssistantPanel';
import { InlineAiMenu } from '../components/editor/InlineAiMenu';
import {
  exportAsDocx,
  exportAsHtml,
  exportAsJson,
  exportAsMarkdown,
  exportAsText,
} from '../utils/exportDocument';

function computeTextStats(text: string): { words: number; chars: number } {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return { words, chars: text.length };
}

/**
 * Unwraps single-paragraph AI text rewrites into inline nodes so replacing
 * selected text inside an existing heading or paragraph preserves structure.
 */
function unwrapInsertableContent(aiDoc: TipTapDocument) {
  const nodes = aiDoc.content || [];
  if (nodes.length === 1 && nodes[0].type === 'paragraph' && Array.isArray(nodes[0].content)) {
    return nodes[0].content;
  }
  return nodes;
}

export function DocumentEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [title, setTitle] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(searchParams.get('ai') === '1');
  const [selectedText, setSelectedText] = useState('');
  const [textStats, setTextStats] = useState({ words: 0, chars: 0 });
  const [conflictDoc, setConflictDoc] = useState<DocumentItem | null>(null);

  const lastSavedContentRef = useRef<string>('');
  const lastSavedTitleRef = useRef<string>('');
  const currentVersionRef = useRef<number>(1);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const isMountedRef = useRef(true);

  const canEdit = doc?.role === 'owner' || doc?.role === 'editor';
  const canManage = doc?.role === 'owner';

  const persistContent = useCallback(
    async (nextContent: TipTapDocument, forceOverwrite = false) => {
      if (!id) return;
      const serialized = JSON.stringify(nextContent);
      if (!forceOverwrite && serialized === lastSavedContentRef.current) {
        setSaveStatus('saved');
        return;
      }

      setSaveStatus('saving');
      try {
        const updated = await documentService.update(id, {
          content: nextContent,
          ...(forceOverwrite ? {} : { expectedVersion: currentVersionRef.current }),
        });
        if (!isMountedRef.current) return;
        lastSavedContentRef.current = serialized;
        currentVersionRef.current = updated.version;
        setDoc(updated);
        setConflictDoc(null);
        setSaveStatus('saved');
      } catch (err) {
        if (!isMountedRef.current) return;
        if (
          axios.isAxiosError(err) &&
          err.response?.status === 409 &&
          err.response?.data?.error?.code === 'VERSION_CONFLICT'
        ) {
          const latest = err.response.data.error.details?.latestDocument as
            | DocumentItem
            | undefined;
          setConflictDoc(latest ?? null);
          setSaveStatus('conflict');
          toast.error('Version conflict detected. Another edit was saved on the server.');
          return;
        }
        setSaveStatus('failed');
        toast.error(getApiErrorMessage(err, 'Failed to save changes'));
      }
    },
    [id]
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Placeholder.configure({
        placeholder: 'Start writing your document...',
      }),
    ],
    editable: false,
    content: { type: 'doc', content: [{ type: 'paragraph' }] },
    onSelectionUpdate: ({ editor: instance }) => {
      const { from, to } = instance.state.selection;
      if (from === to) {
        setSelectedText('');
      } else {
        setSelectedText(instance.state.doc.textBetween(from, to, '\n'));
      }
    },
    onUpdate: ({ editor: instance }) => {
      setTextStats(computeTextStats(instance.getText()));
      if (!canEdit || !id) return;
      const currentJson = instance.getJSON() as TipTapDocument;
      const serialized = JSON.stringify(currentJson);

      if (serialized === lastSavedContentRef.current) {
        setSaveStatus('saved');
        return;
      }

      setSaveStatus('unsaved');
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        void persistContent(currentJson);
      }, 800);
    },
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;

    const loadDocument = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const fetched = await documentService.getById(id);
        if (!active) return;

        setDoc(fetched);
        setTitle(fetched.title);
        lastSavedTitleRef.current = fetched.title;
        currentVersionRef.current = fetched.version ?? 1;

        if (editor) {
          editor.commands.setContent(fetched.content, false);
          editor.setEditable(fetched.role === 'owner' || fetched.role === 'editor');
          lastSavedContentRef.current = JSON.stringify(editor.getJSON());
          setTextStats(computeTextStats(editor.getText()));
        } else {
          lastSavedContentRef.current = JSON.stringify(fetched.content);
        }
        setSaveStatus('saved');
      } catch (err) {
        if (!active) return;
        setLoadError(getApiErrorMessage(err, 'Unable to load document'));
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadDocument();
    return () => {
      active = false;
    };
  }, [id, editor]);

  useEffect(() => {
    if (editor && doc) {
      editor.setEditable(doc.role === 'owner' || doc.role === 'editor');
    }
  }, [editor, doc]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (canEdit && editor) {
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
          void persistContent(editor.getJSON() as TipTapDocument);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canEdit, editor, persistContent]);

  const flushPendingSaveBeforeAi = useCallback(async () => {
    if (!canEdit || !editor) return;
    const currentJson = editor.getJSON() as TipTapDocument;
    if (JSON.stringify(currentJson) !== lastSavedContentRef.current) {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      await persistContent(currentJson);
    }
  }, [canEdit, editor, persistContent]);

  const handleApplyTitle = async (newTitle: string) => {
    if (!id || !canManage) return;
    const trimmed = newTitle.trim();
    if (!trimmed || trimmed === lastSavedTitleRef.current) return;

    setSaveStatus('saving');
    try {
      const updated = await documentService.rename(id, trimmed);
      lastSavedTitleRef.current = updated.title;
      currentVersionRef.current = updated.version;
      setTitle(updated.title);
      setDoc(updated);
      setSaveStatus('saved');
      toast.success('Document title updated');
    } catch (err) {
      setSaveStatus('failed');
      setTitle(lastSavedTitleRef.current);
      toast.error(getApiErrorMessage(err, 'Failed to rename document'));
    }
  };

  const handleTitleBlurOrSubmit = async () => {
    if (!canManage) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setTitle(lastSavedTitleRef.current);
      return;
    }
    await handleApplyTitle(trimmed);
  };

  const handleInsertAiContent = (aiDoc: TipTapDocument) => {
    if (!editor || !canEdit) return;
    const nodes = aiDoc.content || [];
    if (nodes.length === 0) return;
    editor.chain().focus().insertContent(nodes).run();
  };

  const handleReplaceSelectionWithAi = (aiDoc: TipTapDocument) => {
    if (!editor || !canEdit) return;
    const content = unwrapInsertableContent(aiDoc);
    editor.chain().focus().deleteSelection().insertContent(content).run();
  };

  const handleInsertBelowSelection = (aiDoc: TipTapDocument, selectionEnd: number) => {
    if (!editor || !canEdit) return;
    const nodes = aiDoc.content || [];
    if (nodes.length === 0) return;
    editor.chain().focus().setTextSelection(selectionEnd).insertContent(nodes).run();
  };

  const handleReloadLatest = async () => {
    if (!id || !editor) return;
    try {
      const latest = conflictDoc ?? (await documentService.getById(id));
      setDoc(latest);
      setTitle(latest.title);
      lastSavedTitleRef.current = latest.title;
      currentVersionRef.current = latest.version;
      editor.commands.setContent(latest.content, false);
      lastSavedContentRef.current = JSON.stringify(editor.getJSON());
      setTextStats(computeTextStats(editor.getText()));
      setConflictDoc(null);
      setSaveStatus('saved');
      toast.success('Reloaded latest version');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to reload document'));
    }
  };

  const handleExport = async (format: 'md' | 'txt' | 'html' | 'docx' | 'json' | 'print') => {
    setIsExportOpen(false);
    if (!doc) return;
    const currentContent = (editor ? editor.getJSON() : doc.content) as TipTapDocument;
    const docTitle = title || doc.title;

    try {
      if (format === 'md') {
        exportAsMarkdown(docTitle, currentContent);
      } else if (format === 'txt') {
        exportAsText(docTitle, currentContent);
      } else if (format === 'html') {
        exportAsHtml(docTitle, currentContent);
      } else if (format === 'docx') {
        await exportAsDocx(docTitle, currentContent);
      } else if (format === 'json') {
        exportAsJson(docTitle, currentContent);
      } else if (format === 'print') {
        window.print();
        return;
      }
      toast.success(`Exported as .${format}`);
    } catch {
      toast.error(`Failed to export as .${format}`);
    }
  };

  const renderSaveIndicator = () => {
    if (!canEdit) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
          <Eye className="h-3.5 w-3.5" />
          View only
        </span>
      );
    }

    switch (saveStatus) {
      case 'saving':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
            Saving...
          </span>
        );
      case 'unsaved':
        return <span className="text-xs text-amber-600">Unsaved changes</span>;
      case 'conflict':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
            <CloudAlert className="h-3.5 w-3.5" />
            Version conflict
          </span>
        );
      case 'failed':
        return (
          <button
            type="button"
            onClick={() => editor && void persistContent(editor.getJSON() as TipTapDocument)}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
          >
            <CloudAlert className="h-3.5 w-3.5" />
            Save failed — Retry
          </button>
        );
      case 'saved':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Saved
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-100/70">
        <div className="h-14 border-b border-slate-200 bg-white px-6" />
        <div className="mx-auto mt-10 w-full max-w-[816px] animate-pulse rounded-xl border border-slate-200 bg-white p-12">
          <div className="h-8 w-2/3 rounded bg-slate-100" />
          <div className="mt-6 space-y-3">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-5/6 rounded bg-slate-100" />
            <div className="h-4 w-4/6 rounded bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-slate-900">Unable to open document</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {loadError || 'This document does not exist or you do not have access to it.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#EAF2FF]">
      {/* Sticky Editor Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              to="/"
              title="Back to Dashboard"
              className="inline-flex items-center gap-2 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <Logo compact />
            </Link>

            <div className="min-w-0 max-w-md flex-1">
              {canManage ? (
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleTitleBlurOrSubmit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                  maxLength={200}
                  aria-label="Document title"
                  className="w-full truncate rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 sm:text-base"
                />
              ) : (
                <h1
                  title="Only the document owner can rename this document"
                  className="truncate px-2 py-1 text-sm font-semibold text-slate-900 sm:text-base"
                >
                  {doc.title}
                </h1>
              )}
            </div>

            <div className="hidden sm:block">{renderSaveIndicator()}</div>
          </div>

          <div className="flex items-center gap-2">
            <div className="sm:hidden">{renderSaveIndicator()}</div>

            {!canEdit && (
              <button
                type="button"
                onClick={() => setIsAiOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isAiOpen
                    ? 'bg-[#141517] text-white'
                    : 'bg-[#EBF4FF] text-[#141517] hover:bg-[#DCEBFF]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ask AI</span>
              </button>
            )}

            {/* Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setIsExportOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                aria-haspopup="menu"
                aria-expanded={isExportOpen}
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Export</span>
              </button>

              {isExportOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('docx')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-4 w-4 text-blue-600" />
                    Word Document (.docx)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('md')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileCode2 className="h-4 w-4 text-slate-500" />
                    Markdown (.md)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('html')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileCode2 className="h-4 w-4 text-orange-500" />
                    Web Page (.html)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('txt')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-4 w-4 text-slate-500" />
                    Plain Text (.txt)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('json')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileJson className="h-4 w-4 text-emerald-600" />
                    TipTap JSON (.json)
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleExport('print')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4 text-slate-500" />
                    Print / Save as PDF
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141517] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>

            {user && <UserAvatar name={user.name} avatar={user.avatar} size="md" />}
          </div>
        </div>

        {/* Formatting Toolbar or Read-Only Banner */}
        {canEdit ? (
          <EditorToolbar
            editor={editor}
            isAiOpen={isAiOpen}
            onToggleAi={() => setIsAiOpen((prev) => !prev)}
          />
        ) : (
          <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-center text-xs font-medium text-amber-800">
            You have view-only access to this document. Contact {doc.owner.name} to request edit
            permissions.
          </div>
        )}

        {/* Version Conflict Banner */}
        {saveStatus === 'conflict' && (
          <div className="flex flex-wrap items-center justify-center gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
            <span>
              Another session saved a newer version of this document. Reload latest changes or
              overwrite with yours.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReloadLatest}
                className="rounded-md border border-red-300 bg-white px-2.5 py-1 font-medium text-red-700 hover:bg-red-50"
              >
                Reload Latest
              </button>
              <button
                type="button"
                onClick={() =>
                  editor && void persistContent(editor.getJSON() as TipTapDocument, true)
                }
                className="rounded-md bg-red-600 px-2.5 py-1 font-medium text-white hover:bg-red-700"
              >
                Overwrite
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Editor + Optional AI Side Panel */}
      <div className="flex flex-1 items-start">
        <main className="min-w-0 flex-1 px-3 py-6 sm:px-6 sm:py-10">
          <div className="tiptap-editor-canvas mx-auto w-full max-w-[816px] rounded-2xl border border-white bg-white px-6 py-8 shadow-md shadow-slate-900/5 sm:px-14 sm:py-12">
            <InlineAiMenu
              editor={editor}
              documentId={doc._id}
              canEdit={canEdit}
              onReplaceSelection={handleReplaceSelectionWithAi}
              onInsertBelow={handleInsertBelowSelection}
            />
            <EditorContent editor={editor} />
          </div>

          {/* Subtle Word & Version Footer */}
          <div className="no-print mx-auto mt-3 flex max-w-[816px] items-center justify-between px-2 text-xs text-slate-400">
            <span>
              {textStats.words} {textStats.words === 1 ? 'word' : 'words'} · {textStats.chars}{' '}
              characters
            </span>
            <span>Version {doc.version}</span>
          </div>
        </main>

        <AiAssistantPanel
          isOpen={isAiOpen}
          initialTab={canEdit ? undefined : 'ask'}
          documentId={doc._id}
          documentTitle={title || doc.title}
          selectedText={selectedText}
          canEdit={canEdit}
          canManage={canManage}
          onBeforeDocumentContextAi={flushPendingSaveBeforeAi}
          onClose={() => setIsAiOpen(false)}
          onInsertIntoDocument={handleInsertAiContent}
          onReplaceSelection={handleReplaceSelectionWithAi}
          onApplyTitle={handleApplyTitle}
        />
      </div>

      <ShareModal
        document={isShareOpen ? doc : null}
        onClose={() => setIsShareOpen(false)}
        onUpdated={(updated) => setDoc(updated)}
      />
    </div>
  );
}
