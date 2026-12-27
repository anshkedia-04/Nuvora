import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  AlertCircle,
  CheckCheck,
  Copy,
  FastForward,
  FileText,
  Heading,
  Lightbulb,
  MessageSquare,
  PenLine,
  PlusCircle,
  RefreshCw,
  Replace,
  Send,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react-native';
import { aiService } from '../../services/aiService';
import { getApiErrorMessage } from '../../services/api';
import {
  AiChatMessage,
  AiGenerationResult,
  InlineTransformMode,
  SummaryStyle,
  TipTapDocument,
  ToneOption,
} from '../../types';
import { COLORS, SHADOWS } from '../../theme/colors';
import { useTheme } from '../../store/themeStore';
import { AiPreviewRenderer } from './AiPreviewRenderer';
import { useToast } from '../common/ToastProvider';

export type AiPanelTab =
  | 'write'
  | 'improve'
  | 'summarize'
  | 'continue'
  | 'ask'
  | 'custom';

interface AiAssistantModalProps {
  visible: boolean;
  initialTab?: AiPanelTab;
  initialAction?: 'improve' | 'grammar' | 'shorten' | 'expand' | null;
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

const TABS: Array<{ id: AiPanelTab; label: string; Icon: React.ComponentType<{ size?: number; color?: string }> }> = [
  { id: 'write', label: 'Write', Icon: PenLine },
  { id: 'improve', label: 'Improve', Icon: Wand2 },
  { id: 'summarize', label: 'Summarize', Icon: FileText },
  { id: 'continue', label: 'Continue', Icon: FastForward },
  { id: 'ask', label: 'Ask AI', Icon: MessageSquare },
  { id: 'custom', label: 'Custom', Icon: SlidersHorizontal },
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

export function AiAssistantModal({
  visible,
  initialTab = 'write',
  initialAction = null,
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
}: AiAssistantModalProps) {
  const toast = useToast();
  const { colors } = useTheme();
  const [activeTab, setActiveTab] = useState<AiPanelTab>(initialTab);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiGenerationResult | null>(null);
  const [lastRunner, setLastRunner] = useState<(() => Promise<void>) | null>(null);

  // Write tab
  const [writePrompt, setWritePrompt] = useState('');
  const [suggestedTitle, setSuggestedTitle] = useState<string | null>(null);

  // Improve tab
  const [improveText, setImproveText] = useState('');
  const [selectedTone, setSelectedTone] = useState<ToneOption>('professional');

  // Summarize tab
  const [summaryStyle, setSummaryStyle] = useState<SummaryStyle>('short');

  // Continue tab
  const [continueInstruction, setContinueInstruction] = useState('');

  // Custom tab
  const [customPrompt, setCustomPrompt] = useState('');
  const [includeContext, setIncludeContext] = useState(true);

  // Ask AI chat
  const [chatQuestion, setChatQuestion] = useState('');
  const [messages, setMessages] = useState<AiChatMessage[]>([]);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
      setImproveText(selectedText || '');
      setError(null);
      if (initialAction && selectedText.trim()) {
        if (initialAction === 'grammar') {
          void runFixGrammar(selectedText);
        } else {
          void runImprove(selectedText, initialAction);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialTab, initialAction]);

  const execute = async (fn: () => Promise<AiGenerationResult>, needsContext = false) => {
    setError(null);
    setIsLoading(true);
    setResult(null);
    try {
      if (needsContext && onBeforeDocumentContextAi) {
        await onBeforeDocumentContextAi();
      }
      const res = await fn();
      setResult(res);
    } catch (err) {
      setError(getApiErrorMessage(err, 'AI request failed. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const runWrite = (mode: 'write' | 'ideas') => {
    if (!writePrompt.trim()) {
      setError('Please enter a prompt first.');
      return;
    }
    const runner = () =>
      execute(
        () =>
          aiService.write({
            documentId,
            prompt: writePrompt.trim(),
            mode,
            selectedText: selectedText || undefined,
            includeDocumentContext: true,
          }),
        true
      );
    setLastRunner(() => runner);
    void runner();
  };

  const runSuggestTitle = async () => {
    setError(null);
    setIsLoading(true);
    setSuggestedTitle(null);
    try {
      if (onBeforeDocumentContextAi) await onBeforeDocumentContextAi();
      const res = await aiService.generateTitle({ documentId });
      setSuggestedTitle(res.title);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to suggest title'));
    } finally {
      setIsLoading(false);
    }
  };

  const runImprove = (textToUse: string, mode: InlineTransformMode) => {
    if (!textToUse.trim()) {
      setError('Select text in the document or paste text below first.');
      return;
    }
    const runner = () =>
      execute(() => aiService.improve({ documentId, text: textToUse.trim(), mode }));
    setLastRunner(() => runner);
    void runner();
  };

  const runFixGrammar = (textToUse: string) => {
    if (!textToUse.trim()) {
      setError('Select text in the document or paste text below first.');
      return;
    }
    const runner = () =>
      execute(() => aiService.fixGrammar({ documentId, text: textToUse.trim() }));
    setLastRunner(() => runner);
    void runner();
  };

  const runChangeTone = (textToUse: string) => {
    if (!textToUse.trim()) {
      setError('Select text in the document or paste text below first.');
      return;
    }
    const runner = () =>
      execute(() =>
        aiService.changeTone({ documentId, text: textToUse.trim(), tone: selectedTone })
      );
    setLastRunner(() => runner);
    void runner();
  };

  const runSummarize = (style: SummaryStyle) => {
    setSummaryStyle(style);
    const runner = () =>
      execute(
        () =>
          aiService.summarize({
            documentId,
            text: selectedText || undefined,
            style,
          }),
        !selectedText
      );
    setLastRunner(() => runner);
    void runner();
  };

  const runContinue = () => {
    const runner = () =>
      execute(
        () =>
          aiService.continueWriting({
            documentId,
            text: selectedText || undefined,
            instruction: continueInstruction.trim() || undefined,
          }),
        true
      );
    setLastRunner(() => runner);
    void runner();
  };

  const runCustom = () => {
    if (!customPrompt.trim()) {
      setError('Enter a custom instruction first.');
      return;
    }
    const runner = () =>
      execute(
        () =>
          aiService.write({
            documentId,
            prompt: customPrompt.trim(),
            mode: 'custom',
            selectedText: selectedText || undefined,
            includeDocumentContext: includeContext,
          }),
        includeContext
      );
    setLastRunner(() => runner);
    void runner();
  };

  const sendChat = async (questionText?: string) => {
    const q = (questionText ?? chatQuestion).trim();
    if (!q) return;
    setChatQuestion('');
    setError(null);

    const userMsg: AiChatMessage = { id: `u-${Date.now()}`, role: 'user', content: q };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsLoading(true);

    try {
      if (onBeforeDocumentContextAi) await onBeforeDocumentContextAi();
      const res = await aiService.askDocument({
        documentId,
        question: q,
        history: messages.map((m) => ({ role: m.role, content: m.content })),
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', content: res.answer },
      ]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to answer question'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    toast.success('Copied to clipboard');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, { backgroundColor: colors.overlay }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.sparkIcon, { backgroundColor: colors.primaryLight }]}>
                <Sparkles size={16} color={colors.primaryDark} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.text }]}>Nuvora AI</Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
                  {documentTitle || 'Untitled Document'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsRow}
            style={styles.tabsScroll}
          >
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[
                    styles.tabPill,
                    { backgroundColor: active ? colors.primary : colors.surfaceAlt },
                  ]}
                  onPress={() => {
                    setActiveTab(t.id);
                    setError(null);
                  }}
                >
                  <t.Icon size={14} color={active ? COLORS.white : colors.textSecondary} />
                  <Text style={[styles.tabText, { color: active ? COLORS.white : colors.textSecondary }]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!canEdit ? (
            <View style={styles.viewerBanner}>
              <Text style={styles.viewerBannerText}>
                View-only access: you can preview AI outputs & chat, but cannot insert into this document.
              </Text>
            </View>
          ) : null}

          <ScrollView
            style={styles.contentScroll}
            contentContainerStyle={{ paddingBottom: 20, gap: 12 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* WRITE */}
            {activeTab === 'write' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.text }]}>What should AI write?</Text>
                <TextInput
                  style={[styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                  placeholder="Draft a product launch memo, outline a blog post..."
                  placeholderTextColor={colors.textLight}
                  value={writePrompt}
                  onChangeText={setWritePrompt}
                  multiline
                />
                <View style={styles.btnGrid}>
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => runWrite('write')}
                    disabled={isLoading}
                  >
                    <PenLine size={15} color={COLORS.white} />
                    <Text style={styles.primaryBtnText}>AI Write</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => runWrite('ideas')}
                    disabled={isLoading}
                  >
                    <Lightbulb size={15} color={COLORS.primary} />
                    <Text style={styles.secondaryBtnText}>Ideas</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={runSuggestTitle}
                    disabled={isLoading}
                  >
                    <Heading size={15} color={COLORS.primary} />
                    <Text style={styles.secondaryBtnText}>Suggest Title</Text>
                  </TouchableOpacity>
                </View>

                {suggestedTitle ? (
                  <View style={styles.titleSuggestionBox}>
                    <Text style={styles.titleSuggestionLabel}>Suggested Title</Text>
                    <Text style={styles.titleSuggestionText}>{suggestedTitle}</Text>
                    <View style={styles.previewActions}>
                      {canManage && onApplyTitle ? (
                        <TouchableOpacity
                          style={styles.primarySmallBtn}
                          onPress={async () => {
                            await onApplyTitle(suggestedTitle);
                            toast.success('Title updated');
                          }}
                        >
                          <Text style={styles.primarySmallText}>Apply Title</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        style={styles.outlineSmallBtn}
                        onPress={() => handleCopy(suggestedTitle)}
                      >
                        <Copy size={13} color={COLORS.textSecondary} />
                        <Text style={styles.outlineSmallText}>Copy</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* IMPROVE */}
            {activeTab === 'improve' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Text to transform {selectedText ? '(from selection)' : ''}
                </Text>
                <TextInput
                  style={[styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                  placeholder="Select text in the editor or paste text here..."
                  placeholderTextColor={colors.textLight}
                  value={improveText}
                  onChangeText={setImproveText}
                  multiline
                />
                <View style={styles.chipGrid}>
                  {(
                    [
                      { id: 'improve', label: 'Improve' },
                      { id: 'rewrite', label: 'Rewrite' },
                      { id: 'shorten', label: 'Shorten' },
                      { id: 'expand', label: 'Expand' },
                      { id: 'simplify', label: 'Simplify' },
                    ] as const
                  ).map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={styles.actionChip}
                      onPress={() => runImprove(improveText, m.id)}
                      disabled={isLoading}
                    >
                      <Text style={styles.actionChipText}>{m.label}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.actionChip, styles.grammarChip]}
                    onPress={() => runFixGrammar(improveText)}
                    disabled={isLoading}
                  >
                    <CheckCheck size={13} color="#15803D" />
                    <Text style={[styles.actionChipText, { color: '#15803D' }]}>
                      Fix Grammar
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { marginTop: 8 }]}>Change Tone</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {TONE_OPTIONS.map((tone) => (
                    <TouchableOpacity
                      key={tone.value}
                      style={[
                        styles.toneChip,
                        selectedTone === tone.value && styles.toneChipActive,
                      ]}
                      onPress={() => setSelectedTone(tone.value)}
                    >
                      <Text
                        style={[
                          styles.toneText,
                          selectedTone === tone.value && styles.toneTextActive,
                        ]}
                      >
                        {tone.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => runChangeTone(improveText)}
                  disabled={isLoading}
                >
                  <Wand2 size={15} color={COLORS.white} />
                  <Text style={styles.primaryBtnText}>Apply {selectedTone} tone</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* SUMMARIZE */}
            {activeTab === 'summarize' ? (
              <View style={styles.section}>
                <Text style={styles.helperText}>
                  {selectedText
                    ? 'Summarizing your selected text.'
                    : 'Summarizing the full document.'}
                </Text>
                <View style={styles.btnGrid}>
                  {(
                    [
                      { id: 'short', label: 'Short' },
                      { id: 'detailed', label: 'Detailed' },
                      { id: 'bullet', label: 'Bullet Points' },
                    ] as const
                  ).map((s) => (
                    <TouchableOpacity
                      key={s.id}
                      style={[
                        styles.secondaryBtn,
                        summaryStyle === s.id && styles.secondaryBtnActive,
                      ]}
                      onPress={() => runSummarize(s.id)}
                      disabled={isLoading}
                    >
                      <Text
                        style={[
                          styles.secondaryBtnText,
                          summaryStyle === s.id && { color: COLORS.white },
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            {/* CONTINUE */}
            {activeTab === 'continue' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.text }]}>Optional direction</Text>
                <TextInput
                  style={[styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                  placeholder="e.g., Add a conclusion with next steps..."
                  placeholderTextColor={colors.textLight}
                  value={continueInstruction}
                  onChangeText={setContinueInstruction}
                  multiline
                />
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={runContinue}
                  disabled={isLoading}
                >
                  <FastForward size={15} color={COLORS.white} />
                  <Text style={styles.primaryBtnText}>Continue Writing</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* CUSTOM */}
            {activeTab === 'custom' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: colors.text }]}>Custom prompt</Text>
                <TextInput
                  style={[styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                  placeholder="Describe any transformation or writing task..."
                  placeholderTextColor={colors.textLight}
                  value={customPrompt}
                  onChangeText={setCustomPrompt}
                  multiline
                />
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Include full document context</Text>
                  <Switch
                    value={includeContext}
                    onValueChange={setIncludeContext}
                    trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryBorder }}
                    thumbColor={includeContext ? COLORS.primary : COLORS.white}
                  />
                </View>
                <View style={styles.chipGrid}>
                  {CUSTOM_EXAMPLES.map((ex) => (
                    <TouchableOpacity
                      key={ex}
                      style={styles.exampleChip}
                      onPress={() => setCustomPrompt(ex)}
                    >
                      <Text style={styles.exampleChipText}>{ex}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={runCustom}
                  disabled={isLoading}
                >
                  <Sparkles size={15} color={COLORS.white} />
                  <Text style={styles.primaryBtnText}>Run Custom Prompt</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* ASK AI CHAT */}
            {activeTab === 'ask' ? (
              <View style={styles.section}>
                {messages.length === 0 ? (
                  <View style={styles.chipGrid}>
                    {ASK_SUGGESTIONS.map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={styles.exampleChip}
                        onPress={() => void sendChat(s)}
                      >
                        <Text style={styles.exampleChipText}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                <View style={styles.chatList}>
                  {messages.map((m) => (
                    <View
                      key={m.id}
                      style={[
                        styles.chatBubble,
                        m.role === 'user'
                          ? { backgroundColor: colors.primary, alignSelf: 'flex-end' }
                          : { backgroundColor: colors.surfaceAlt, alignSelf: 'flex-start' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chatText,
                          { color: m.role === 'user' ? COLORS.white : colors.text },
                        ]}
                      >
                        {m.content}
                      </Text>
                      {m.role === 'assistant' ? (
                        <TouchableOpacity
                          style={styles.chatCopy}
                          onPress={() => handleCopy(m.content)}
                        >
                          <Copy size={12} color={COLORS.textMuted} />
                          <Text style={styles.chatCopyText}>Copy</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ))}
                </View>

                <View style={styles.chatInputRow}>
                  <TextInput
                    style={[styles.chatInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                    placeholder="Ask anything about this document..."
                    placeholderTextColor={colors.textLight}
                    value={chatQuestion}
                    onChangeText={setChatQuestion}
                    onSubmitEditing={() => void sendChat()}
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, (!chatQuestion.trim() || isLoading) && styles.disabled]}
                    onPress={() => void sendChat()}
                    disabled={!chatQuestion.trim() || isLoading}
                  >
                    <Send size={16} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {/* Loading */}
            {isLoading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadingText}>Thinking with Groq AI...</Text>
              </View>
            ) : null}

            {/* Error */}
            {error ? (
              <View style={styles.errorBox}>
                <AlertCircle size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {/* Generation Preview */}
            {result && activeTab !== 'ask' ? (
              <View style={[styles.previewCard, { borderColor: colors.primaryBorder, backgroundColor: colors.background }]}>
                <Text style={[styles.previewHeader, { color: colors.primaryDark }]}>AI Preview</Text>
                <AiPreviewRenderer doc={result.tiptapDoc} />
                <View style={[styles.previewActions, { borderTopColor: colors.border }]}>
                  {canEdit ? (
                    <TouchableOpacity
                      style={[styles.primarySmallBtn, { backgroundColor: colors.primary }]}
                      onPress={() => {
                        onInsertIntoDocument(result.tiptapDoc);
                        toast.success('Inserted into document');
                        onClose();
                      }}
                    >
                      <PlusCircle size={14} color={COLORS.white} />
                      <Text style={styles.primarySmallText}>Insert</Text>
                    </TouchableOpacity>
                  ) : null}
                  {canEdit && selectedText.trim().length > 0 ? (
                    <TouchableOpacity
                      style={[styles.secondarySmallBtn, { backgroundColor: colors.primaryLight }]}
                      onPress={() => {
                        onReplaceSelection(result.tiptapDoc);
                        toast.success('Replaced selection');
                        onClose();
                      }}
                    >
                      <Replace size={14} color={colors.primaryDark} />
                      <Text style={[styles.secondarySmallText, { color: colors.primaryDark }]}>Replace</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={[styles.outlineSmallBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                    onPress={() => handleCopy(result.text)}
                  >
                    <Copy size={13} color={colors.textSecondary} />
                    <Text style={[styles.outlineSmallText, { color: colors.textSecondary }]}>Copy</Text>
                  </TouchableOpacity>
                  {lastRunner ? (
                    <TouchableOpacity
                      style={[styles.outlineSmallBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                      onPress={() => void lastRunner()}
                    >
                      <RefreshCw size={13} color={colors.textSecondary} />
                      <Text style={[styles.outlineSmallText, { color: colors.textSecondary }]}>Retry</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '90%',
    minHeight: '55%',
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 24,
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sparkIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    maxWidth: 240,
  },
  tabsScroll: {
    maxHeight: 40,
    marginBottom: 12,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceAlt,
  },
  tabPillActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.white,
  },
  viewerBanner: {
    backgroundColor: COLORS.warningLight,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  viewerBannerText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '500',
  },
  contentScroll: {
    flex: 1,
  },
  section: {
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  helperText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  textarea: {
    minHeight: 84,
    maxHeight: 160,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
    textAlignVertical: 'top',
  },
  btnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryBtnActive: {
    backgroundColor: COLORS.primary,
  },
  secondaryBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionChip: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  grammarChip: {
    backgroundColor: COLORS.successLight,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  toneChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: COLORS.surface,
  },
  toneChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  toneText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  toneTextActive: {
    color: COLORS.primary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  exampleChip: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  exampleChipText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  chatList: {
    gap: 8,
  },
  chatBubble: {
    borderRadius: 14,
    padding: 12,
    maxWidth: '90%',
  },
  userBubble: {
    backgroundColor: COLORS.primary,
    alignSelf: 'flex-end',
  },
  aiBubble: {
    backgroundColor: COLORS.surfaceAlt,
    alignSelf: 'flex-start',
  },
  chatText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.text,
  },
  chatCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  chatCopyText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  chatInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.danger,
  },
  titleSuggestionBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    padding: 12,
    gap: 6,
  },
  titleSuggestionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
    textTransform: 'uppercase',
  },
  titleSuggestionText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  previewCard: {
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  previewHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  previewActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  primarySmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  primarySmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  secondarySmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  secondarySmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
  },
  outlineSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  outlineSmallText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
