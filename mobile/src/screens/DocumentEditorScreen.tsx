import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

const NativeWebView = WebView as unknown as React.ComponentType<
  React.PropsWithChildren<Record<string, unknown> & { ref?: React.Ref<unknown> }>
>;
import axios from 'axios';
import {
  ArrowLeft,
  CheckCircle2,
  CloudAlert,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  Lock,
  Printer,
  Share2,
  Sparkles,
} from 'lucide-react-native';
import { documentService } from '../services/documentService';
import { getApiErrorMessage } from '../services/api';
import { DocumentItem, RootStackParamList, SaveStatus, TipTapDocument } from '../types';
import { useDocumentStore } from '../store/documentStore';
import { useTheme } from '../store/themeStore';
import { COLORS, SHADOWS } from '../theme/colors';
import { EDITOR_HTML } from '../components/editor/editorHtml';
import {
  EditorToolbar,
  EditorToolbarState,
  INITIAL_TOOLBAR_STATE,
} from '../components/editor/EditorToolbar';
import { AiAssistantModal, AiPanelTab } from '../components/editor/AiAssistantModal';
import { ShareModal } from '../components/sharing/ShareModal';
import { useToast } from '../components/common/ToastProvider';
import {
  exportAsDocx,
  exportAsHtml,
  exportAsJson,
  exportAsMarkdown,
  exportAsPdfPrint,
  exportAsText,
} from '../utils/exportDocument';

type Props = NativeStackScreenProps<RootStackParamList, 'DocumentEditor'>;

function computeTextStats(text: string): { words: number; chars: number } {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  return { words, chars: text.length };
}

function unwrapInsertableContent(aiDoc: TipTapDocument) {
  const nodes = aiDoc.content || [];
  if (nodes.length === 1 && nodes[0].type === 'paragraph' && Array.isArray(nodes[0].content)) {
    return nodes[0].content;
  }
  return nodes;
}

export function DocumentEditorScreen({ route, navigation }: Props) {
  const { id, openAi } = route.params;
  const toast = useToast();
  const { colors, isDark } = useTheme();
  const upsertDocument = useDocumentStore((s) => s.upsertDocument);

  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [title, setTitle] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(Boolean(openAi));
  const [aiTab, setAiTab] = useState<AiPanelTab>('write');
  const [aiInitialAction, setAiInitialAction] = useState<
    'improve' | 'grammar' | 'shorten' | 'expand' | null
  >(null);
  const [selectedText, setSelectedText] = useState('');
  const [textStats, setTextStats] = useState({ words: 0, chars: 0 });
  const [toolbarState, setToolbarState] = useState<EditorToolbarState>(INITIAL_TOOLBAR_STATE);
  const [conflictDoc, setConflictDoc] = useState<DocumentItem | null>(null);
  const [editorReady, setEditorReady] = useState(false);

  const webViewRef = useRef<WebView>(null);
  const latestContentRef = useRef<TipTapDocument>({ type: 'doc', content: [{ type: 'paragraph' }] });
  const lastSavedContentRef = useRef<string>('');
  const lastSavedTitleRef = useRef<string>('');
  const currentVersionRef = useRef<number>(1);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canEdit = doc?.role === 'owner' || doc?.role === 'editor';
  const canManage = doc?.role === 'owner';

  const sendToEditor = useCallback((payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    const js = `window.__nuvoraHandleMessage && window.__nuvoraHandleMessage(${JSON.stringify(serialized)}); true;`;
    webViewRef.current?.injectJavaScript(js);
  }, []);

  const persistContent = useCallback(
    async (nextContent: TipTapDocument, forceOverwrite = false) => {
      const serialized = JSON.stringify(nextContent);
      if (!forceOverwrite && serialized === lastSavedContentRef.current) {
        setSaveStatus('saved');
        return;
      }
      setSaveStatus('saving');
      try {
        const updated = await documentService.update(id, {
          content: nextContent,
          expectedVersion: forceOverwrite ? undefined : currentVersionRef.current,
        });
        lastSavedContentRef.current = JSON.stringify(updated.content);
        currentVersionRef.current = updated.version;
        setDoc(updated);
        upsertDocument(updated);
        setSaveStatus('saved');
        setConflictDoc(null);
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          setSaveStatus('conflict');
          const latest = await documentService.getById(id).catch(() => null);
          setConflictDoc(latest);
          toast.error('Version conflict detected. Choose how to resolve.');
        } else {
          setSaveStatus('failed');
          toast.error(getApiErrorMessage(err, 'Failed to save changes'));
        }
      }
    },
    [id, toast, upsertDocument]
  );

  const loadDocument = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const fetched = await documentService.getById(id);
      setDoc(fetched);
      setTitle(fetched.title);
      latestContentRef.current = fetched.content;
      lastSavedContentRef.current = JSON.stringify(fetched.content);
      lastSavedTitleRef.current = fetched.title;
      currentVersionRef.current = fetched.version;
      setSaveStatus('saved');
      setIsLoading(false);
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'Failed to load document'));
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDocument();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [loadDocument]);

  useEffect(() => {
    if (editorReady && doc) {
      sendToEditor({ type: 'setContent', content: doc.content });
      sendToEditor({ type: 'setEditable', editable: doc.role === 'owner' || doc.role === 'editor' });
      sendToEditor({ type: 'setTheme', theme: isDark ? 'dark' : 'light' });
    }
  }, [editorReady, doc?._id, doc?.role, isDark, sendToEditor]);

  useEffect(() => {
    if (editorReady) {
      sendToEditor({ type: 'setTheme', theme: isDark ? 'dark' : 'light' });
    }
  }, [editorReady, isDark, sendToEditor]);

  const scheduleAutoSave = useCallback(
    (nextContent: TipTapDocument) => {
      if (!canEdit) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSaveStatus('unsaved');
      saveTimerRef.current = setTimeout(() => {
        void persistContent(nextContent);
      }, 800);
    },
    [canEdit, persistContent]
  );

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === 'ready') {
          setEditorReady(true);
          if (msg.toolbar) setToolbarState(msg.toolbar);
        } else if (msg.type === 'contentChange') {
          latestContentRef.current = msg.content;
          if (typeof msg.text === 'string') {
            setTextStats(computeTextStats(msg.text));
          }
          if (msg.toolbar) setToolbarState(msg.toolbar);
          scheduleAutoSave(msg.content);
        } else if (msg.type === 'contentSynced') {
          if (typeof msg.text === 'string') {
            setTextStats(computeTextStats(msg.text));
          }
          if (msg.toolbar) setToolbarState(msg.toolbar);
        } else if (msg.type === 'selectionChange') {
          setSelectedText(msg.selectedText || '');
          if (msg.toolbar) setToolbarState(msg.toolbar);
        } else if (msg.type === 'toolbarState') {
          if (msg.toolbar) setToolbarState(msg.toolbar);
        }
      } catch {
        // ignore invalid messages
      }
    },
    [scheduleAutoSave]
  );

  const handleTitleBlur = async () => {
    if (!canManage || !doc) return;
    const trimmed = title.trim() || 'Untitled Document';
    if (trimmed === lastSavedTitleRef.current) {
      setTitle(trimmed);
      return;
    }
    try {
      const updated = await documentService.rename(doc._id, trimmed);
      lastSavedTitleRef.current = updated.title;
      setTitle(updated.title);
      setDoc(updated);
      upsertDocument(updated);
    } catch (err) {
      setTitle(lastSavedTitleRef.current);
      toast.error(getApiErrorMessage(err, 'Failed to rename document'));
    }
  };

  const handleApplyAiTitle = async (newTitle: string) => {
    if (!canManage || !doc) return;
    const updated = await documentService.rename(doc._id, newTitle);
    lastSavedTitleRef.current = updated.title;
    setTitle(updated.title);
    setDoc(updated);
    upsertDocument(updated);
  };

  const handleExport = async (
    format: 'docx' | 'md' | 'html' | 'txt' | 'json' | 'pdf'
  ) => {
    setIsExportOpen(false);
    const currentTitle = title.trim() || 'Untitled Document';
    const currentContent = latestContentRef.current;
    try {
      if (format === 'docx') await exportAsDocx(currentTitle, currentContent);
      else if (format === 'md') await exportAsMarkdown(currentTitle, currentContent);
      else if (format === 'html') await exportAsHtml(currentTitle, currentContent);
      else if (format === 'txt') await exportAsText(currentTitle, currentContent);
      else if (format === 'json') await exportAsJson(currentTitle, currentContent);
      else if (format === 'pdf') await exportAsPdfPrint(currentTitle, currentContent);
      toast.success(`Exported as ${format.toUpperCase()}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const flushSaveBeforeAi = async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (canEdit) {
      await persistContent(latestContentRef.current);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Opening document...</Text>
      </SafeAreaView>
    );
  }

  if (loadError || !doc) {
    return (
      <SafeAreaView style={styles.center}>
        <CloudAlert size={40} color={COLORS.danger} />
        <Text style={styles.errorTitle}>Unable to open document</Text>
        <Text style={styles.errorDesc}>{loadError || 'Document not found'}</Text>
        <TouchableOpacity style={styles.backHomeBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backHomeText}>Back to Dashboard</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const statusMeta =
    saveStatus === 'saving'
      ? { label: 'Saving…', color: COLORS.primary }
      : saveStatus === 'unsaved'
        ? { label: 'Unsaved', color: COLORS.warning }
        : saveStatus === 'failed'
          ? { label: 'Save failed', color: COLORS.danger }
          : saveStatus === 'conflict'
            ? { label: 'Conflict', color: COLORS.danger }
            : { label: 'Saved', color: COLORS.success };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={async () => {
            if (saveTimerRef.current) {
              clearTimeout(saveTimerRef.current);
              if (canEdit) await persistContent(latestContentRef.current);
            }
            navigation.goBack();
          }}
        >
          <ArrowLeft size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.statusWrap}>
          {saveStatus === 'saving' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : saveStatus === 'saved' ? (
            <CheckCircle2 size={14} color={statusMeta.color} />
          ) : (
            <CloudAlert size={14} color={statusMeta.color} />
          )}
          <Text style={[styles.statusText, { color: statusMeta.color }]}>
            {statusMeta.label}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={[styles.aiHeaderBtn, { backgroundColor: colors.primaryLight, borderColor: colors.primaryBorder }]}
            onPress={() => {
              setAiInitialAction(null);
              setAiTab('write');
              setIsAiOpen(true);
            }}
          >
            <Sparkles size={15} color={colors.primaryDark} />
            <Text style={[styles.aiHeaderText, { color: colors.primaryDark }]}>AI</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => setIsExportOpen(true)}>
            <Download size={19} color={colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => setIsShareOpen(true)}>
            <Share2 size={19} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Title & Role Bar */}
      <View style={[styles.titleBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TextInput
          style={[styles.titleInput, { color: colors.text }]}
          value={title}
          onChangeText={setTitle}
          onBlur={() => void handleTitleBlur()}
          editable={canManage}
          placeholder="Untitled Document"
          placeholderTextColor={colors.textLight}
          returnKeyType="done"
        />
        <View style={styles.metaBar}>
          <View style={[styles.rolePill, { backgroundColor: colors.surfaceAlt }]}>
            {doc.role === 'viewer' ? (
              <Eye size={11} color={colors.cardRoleViewerText} />
            ) : (
              <Lock size={11} color={colors.primaryDark} />
            )}
            <Text style={[styles.roleText, { color: colors.textSecondary }]}>
              {doc.role === 'owner'
                ? 'Owner'
                : doc.role === 'editor'
                  ? 'Editor'
                  : 'Viewer (Read-only)'}
            </Text>
          </View>
          <Text style={[styles.statsText, { color: colors.textLight }]}>
            {textStats.words} words · {textStats.chars} chars
          </Text>
        </View>
      </View>

      {/* Conflict Banner */}
      {saveStatus === 'conflict' ? (
        <View style={styles.conflictBanner}>
          <Text style={styles.conflictText}>
            This document was updated elsewhere.
          </Text>
          <View style={styles.conflictBtns}>
            <TouchableOpacity
              style={styles.conflictBtnReload}
              onPress={() => {
                if (conflictDoc) {
                  setDoc(conflictDoc);
                  setTitle(conflictDoc.title);
                  latestContentRef.current = conflictDoc.content;
                  lastSavedContentRef.current = JSON.stringify(conflictDoc.content);
                  currentVersionRef.current = conflictDoc.version;
                  sendToEditor({ type: 'setContent', content: conflictDoc.content });
                  setSaveStatus('saved');
                  setConflictDoc(null);
                  toast.success('Reloaded latest version');
                } else {
                  void loadDocument();
                }
              }}
            >
              <Text style={styles.conflictReloadText}>Reload</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.conflictBtnOverwrite}
              onPress={() => void persistContent(latestContentRef.current, true)}
            >
              <Text style={styles.conflictOverwriteText}>Keep Mine</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Editor + Native Toolbar */}
      <KeyboardAvoidingView
        style={[styles.editorContainer, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <NativeWebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: EDITOR_HTML }}
          onMessage={handleWebViewMessage}
          style={[styles.webview, { backgroundColor: colors.background }]}
          scrollEnabled
          keyboardDisplayRequiresUserAction={false}
          hideKeyboardAccessoryView
          javaScriptEnabled
          domStorageEnabled
        />

        <EditorToolbar
          state={toolbarState}
          disabled={!canEdit}
          selectedText={selectedText}
          onCommand={(cmd, value) => sendToEditor({ type: 'command', cmd, value })}
          onOpenInlineAi={(action) => {
            if (action === 'ask') {
              setAiTab('ask');
              setAiInitialAction(null);
            } else {
              setAiTab('improve');
              setAiInitialAction(action);
            }
            setIsAiOpen(true);
          }}
        />
      </KeyboardAvoidingView>

      {/* Export Sheet */}
      <Modal
        visible={isExportOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsExportOpen(false)}
      >
        <TouchableOpacity
          style={[styles.sheetOverlay, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setIsExportOpen(false)}
        >
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Export Document</Text>
            {(
              [
                { id: 'docx', label: 'Word Document (.docx)', Icon: FileText },
                { id: 'md', label: 'Markdown (.md)', Icon: FileCode2 },
                { id: 'html', label: 'HTML Webpage (.html)', Icon: FileCode2 },
                { id: 'txt', label: 'Plain Text (.txt)', Icon: FileText },
                { id: 'json', label: 'TipTap JSON (.json)', Icon: FileJson },
                { id: 'pdf', label: 'Print / Save as PDF', Icon: Printer },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={styles.exportItem}
                onPress={() => void handleExport(opt.id)}
              >
                <opt.Icon size={18} color={colors.primary} />
                <Text style={[styles.exportText, { color: colors.text }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Share Modal */}
      <ShareModal
        visible={isShareOpen}
        doc={doc}
        onClose={() => setIsShareOpen(false)}
        onUpdated={(updated) => {
          setDoc(updated);
          upsertDocument(updated);
        }}
      />

      {/* AI Assistant Modal */}
      <AiAssistantModal
        visible={isAiOpen}
        initialTab={aiTab}
        initialAction={aiInitialAction}
        documentId={doc._id}
        documentTitle={title}
        selectedText={selectedText}
        canEdit={canEdit}
        canManage={canManage}
        onBeforeDocumentContextAi={flushSaveBeforeAi}
        onClose={() => setIsAiOpen(false)}
        onInsertIntoDocument={(aiDoc) => {
          sendToEditor({ type: 'insertContent', nodes: aiDoc.content || [] });
        }}
        onReplaceSelection={(aiDoc) => {
          sendToEditor({ type: 'replaceSelection', nodes: unwrapInsertableContent(aiDoc) });
        }}
        onApplyTitle={handleApplyAiTitle}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  errorDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  backHomeBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 8,
  },
  backHomeText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  aiHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    marginRight: 2,
  },
  aiHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  titleBar: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    paddingVertical: 2,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  statsText: {
    fontSize: 11,
    color: COLORS.textLight,
    fontWeight: '500',
  },
  conflictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.dangerLight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  conflictText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '600',
  },
  conflictBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  conflictBtnReload: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  conflictReloadText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  conflictBtnOverwrite: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  conflictOverwriteText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  editorContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 34,
    gap: 4,
    ...SHADOWS.lg,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  exportItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 6,
  },
  exportText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
});
