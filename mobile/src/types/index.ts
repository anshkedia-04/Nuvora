export interface User {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  bio?: string;
  jobTitle?: string;
  company?: string;
  location?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type SharePermission = 'editor' | 'viewer';
export type DocumentRole = 'owner' | SharePermission;
export type DocumentFilter = 'all' | 'owned' | 'shared' | 'recent' | 'trash';

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface TipTapDocument {
  type: 'doc';
  content: TipTapNode[];
}

export interface ShareEntry {
  user: User;
  permission: SharePermission;
  sharedAt: string;
}

export interface DocumentItem {
  _id: string;
  title: string;
  content: TipTapDocument;
  owner: User;
  sharedWith: ShareEntry[];
  role: DocumentRole;
  version: number;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'failed' | 'conflict';

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ToneOption =
  | 'professional'
  | 'formal'
  | 'casual'
  | 'friendly'
  | 'persuasive'
  | 'academic'
  | 'concise';

export type SummaryStyle = 'short' | 'detailed' | 'bullet';

export type InlineTransformMode =
  | 'improve'
  | 'rewrite'
  | 'shorten'
  | 'expand'
  | 'simplify';

export interface AiTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AiGenerationResult {
  text: string;
  tiptapDoc: TipTapDocument;
  model: string;
  usage: AiTokenUsage | null;
  canApplyToDocument: boolean;
}

export interface AiTitleResult {
  title: string;
  model: string;
  usage: AiTokenUsage | null;
  canApplyToDocument: boolean;
}

export interface AiChatResult {
  answer: string;
  model: string;
  usage: AiTokenUsage | null;
  canApplyToDocument: boolean;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Dashboard: undefined;
  DocumentEditor: { id: string; openAi?: boolean };
  Profile: undefined;
};
