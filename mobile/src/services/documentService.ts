import { Platform } from 'react-native';
import { api } from './api';
import { DocumentFilter, DocumentItem, SharePermission, TipTapDocument } from '../types';

export interface PickedUploadFile {
  uri: string;
  name: string;
  mimeType?: string;
  file?: File;
}

export const documentService = {
  async list(filter: DocumentFilter = 'all', search = ''): Promise<DocumentItem[]> {
    const params: Record<string, string> = { filter };
    if (search.trim()) {
      params.search = search.trim();
    }
    const res = await api.get<{ success: true; data: { documents: DocumentItem[] } }>(
      '/documents',
      { params }
    );
    return res.data.data.documents;
  },

  async getById(id: string): Promise<DocumentItem> {
    const res = await api.get<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}`
    );
    return res.data.data.document;
  },

  async create(payload?: { title?: string; content?: TipTapDocument }): Promise<DocumentItem> {
    const res = await api.post<{ success: true; data: { document: DocumentItem } }>(
      '/documents',
      payload ?? {}
    );
    return res.data.data.document;
  },

  async update(
    id: string,
    payload: { title?: string; content?: TipTapDocument; expectedVersion?: number }
  ): Promise<DocumentItem> {
    const res = await api.patch<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}`,
      payload
    );
    return res.data.data.document;
  },

  async rename(id: string, title: string): Promise<DocumentItem> {
    const res = await api.patch<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/rename`,
      { title }
    );
    return res.data.data.document;
  },

  async remove(id: string, permanent = false): Promise<string> {
    const res = await api.delete<{ success: true; data: { deletedId: string } }>(
      `/documents/${id}`,
      { params: permanent ? { permanent: 'true' } : undefined }
    );
    return res.data.data.deletedId;
  },

  async restore(id: string): Promise<DocumentItem> {
    const res = await api.post<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/restore`
    );
    return res.data.data.document;
  },

  async importFile(picked: PickedUploadFile): Promise<DocumentItem> {
    const formData = new FormData();
    if (Platform.OS === 'web' && picked.file) {
      formData.append('file', picked.file);
    } else {
      formData.append('file', {
        uri: picked.uri,
        name: picked.name,
        type: picked.mimeType || 'application/octet-stream',
      } as unknown as Blob);
    }

    const res = await api.post<{ success: true; data: { document: DocumentItem } }>(
      '/documents/import',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return res.data.data.document;
  },

  async share(
    id: string,
    payload: { userId?: string; email?: string; permission: SharePermission }
  ): Promise<DocumentItem> {
    const res = await api.post<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/share`,
      payload
    );
    return res.data.data.document;
  },

  async updateSharePermission(
    id: string,
    userId: string,
    permission: SharePermission
  ): Promise<DocumentItem> {
    const res = await api.patch<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/share/${userId}`,
      { permission }
    );
    return res.data.data.document;
  },

  async removeShare(id: string, userId: string): Promise<DocumentItem> {
    const res = await api.delete<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/share/${userId}`
    );
    return res.data.data.document;
  },
};
