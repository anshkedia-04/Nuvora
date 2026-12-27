import { create } from 'zustand';
import { getApiErrorMessage } from '../services/api';
import { documentService, PickedUploadFile } from '../services/documentService';
import { DocumentFilter, DocumentItem } from '../types';

interface DocumentState {
  documents: DocumentItem[];
  isLoading: boolean;
  error: string | null;
  filter: DocumentFilter;
  searchQuery: string;
  setFilter: (filter: DocumentFilter) => void;
  setSearchQuery: (query: string) => void;
  fetchDocuments: (filter?: DocumentFilter, search?: string) => Promise<void>;
  createDocument: (title?: string) => Promise<DocumentItem>;
  importDocument: (file: PickedUploadFile) => Promise<DocumentItem>;
  renameDocument: (id: string, title: string) => Promise<DocumentItem>;
  deleteDocument: (id: string, permanent?: boolean) => Promise<void>;
  restoreDocument: (id: string) => Promise<DocumentItem>;
  upsertDocument: (doc: DocumentItem) => void;
  reset: () => void;
}

export const useDocumentStore = create<DocumentState>((set, get) => ({
  documents: [],
  isLoading: false,
  error: null,
  filter: 'all',
  searchQuery: '',

  setFilter: (filter) => set({ filter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  fetchDocuments: async (overrideFilter, overrideSearch) => {
    const filter = overrideFilter ?? get().filter;
    const search = overrideSearch ?? get().searchQuery;
    set({ isLoading: true, error: null });
    try {
      const documents = await documentService.list(filter, search);
      set({ documents, isLoading: false, error: null });
    } catch (err) {
      set({
        isLoading: false,
        error: getApiErrorMessage(err, 'Failed to load documents'),
      });
    }
  },

  createDocument: async (title) => {
    const doc = await documentService.create(title ? { title } : undefined);
    set((state) => ({ documents: [doc, ...state.documents] }));
    return doc;
  },

  importDocument: async (file) => {
    const doc = await documentService.importFile(file);
    set((state) => ({ documents: [doc, ...state.documents] }));
    return doc;
  },

  renameDocument: async (id, title) => {
    const updated = await documentService.rename(id, title);
    set((state) => ({
      documents: state.documents.map((d) => (d._id === id ? updated : d)),
    }));
    return updated;
  },

  deleteDocument: async (id, permanent = false) => {
    await documentService.remove(id, permanent);
    set((state) => ({
      documents: state.documents.filter((d) => d._id !== id),
    }));
  },

  restoreDocument: async (id) => {
    const restored = await documentService.restore(id);
    set((state) => ({
      documents: state.documents.filter((d) => d._id !== id),
    }));
    return restored;
  },

  upsertDocument: (doc) => {
    set((state) => {
      const exists = state.documents.some((d) => d._id === doc._id);
      return {
        documents: exists
          ? state.documents.map((d) => (d._id === doc._id ? doc : d))
          : [doc, ...state.documents],
      };
    });
  },

  reset: () =>
    set({ documents: [], isLoading: false, error: null, filter: 'all', searchQuery: '' }),
}));
