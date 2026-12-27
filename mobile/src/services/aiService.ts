import { api } from './api';
import {
  AiChatResult,
  AiGenerationResult,
  AiTitleResult,
  InlineTransformMode,
  SummaryStyle,
  ToneOption,
} from '../types';

export const aiService = {
  async write(payload: {
    documentId?: string;
    prompt: string;
    mode?: 'write' | 'ideas' | 'custom';
    selectedText?: string;
    includeDocumentContext?: boolean;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/write',
      payload
    );
    return res.data.data;
  },

  async improve(payload: {
    documentId?: string;
    text: string;
    mode?: InlineTransformMode;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/improve',
      payload
    );
    return res.data.data;
  },

  async summarize(payload: {
    documentId?: string;
    text?: string;
    style: SummaryStyle;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/summarize',
      payload
    );
    return res.data.data;
  },

  async continueWriting(payload: {
    documentId?: string;
    text?: string;
    instruction?: string;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/continue',
      payload
    );
    return res.data.data;
  },

  async changeTone(payload: {
    documentId?: string;
    text: string;
    tone: ToneOption;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/change-tone',
      payload
    );
    return res.data.data;
  },

  async fixGrammar(payload: {
    documentId?: string;
    text: string;
  }): Promise<AiGenerationResult> {
    const res = await api.post<{ success: true; data: AiGenerationResult }>(
      '/ai/fix-grammar',
      payload
    );
    return res.data.data;
  },

  async generateTitle(payload: {
    documentId?: string;
    text?: string;
  }): Promise<AiTitleResult> {
    const res = await api.post<{ success: true; data: AiTitleResult }>(
      '/ai/generate-title',
      payload
    );
    return res.data.data;
  },

  async askDocument(payload: {
    documentId: string;
    question: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<AiChatResult> {
    const res = await api.post<{ success: true; data: AiChatResult }>(
      '/ai/ask-document',
      payload
    );
    return res.data.data;
  },
};
