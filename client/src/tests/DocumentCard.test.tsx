import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DocumentCard } from '../components/dashboard/DocumentCard';
import { DocumentItem } from '../types';

const sampleOwnedDoc: DocumentItem = {
  _id: 'doc-1',
  title: 'Product Requirements Document',
  content: {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Core MVP objectives.' }] }],
  },
  owner: {
    _id: 'user-1',
    name: 'Ansh Kedia',
    email: 'ansh@ajaia.demo',
    avatar: 'AK',
  },
  sharedWith: [
    {
      user: {
        _id: 'user-2',
        name: 'Priya Sharma',
        email: 'priya@ajaia.demo',
        avatar: 'PS',
      },
      permission: 'editor',
      sharedAt: new Date().toISOString(),
    },
  ],
  role: 'owner',
  version: 1,
  isDeleted: false,
  deletedAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('DocumentCard', () => {
  it('displays title, preview, owner status, and owner actions', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onShare = vi.fn();
    const onDelete = vi.fn();
    const onRename = vi.fn().mockResolvedValue(undefined);

    render(
      <DocumentCard
        document={sampleOwnedDoc}
        onOpen={onOpen}
        onRename={onRename}
        onShare={onShare}
        onDelete={onDelete}
      />
    );

    expect(screen.getByText('Product Requirements Document')).toBeInTheDocument();
    expect(screen.getByText('Core MVP objectives.')).toBeInTheDocument();
    expect(screen.getByText('Shared (1)')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Share document'));
    expect(onShare).toHaveBeenCalledWith(sampleOwnedDoc);
    expect(onOpen).not.toHaveBeenCalled();

    await user.click(screen.getByText('Product Requirements Document'));
    expect(onOpen).toHaveBeenCalledWith('doc-1');
  });

  it('hides owner-only actions for viewer documents', () => {
    const viewerDoc: DocumentItem = {
      ...sampleOwnedDoc,
      role: 'viewer',
    };

    render(
      <DocumentCard
        document={viewerDoc}
        onOpen={vi.fn()}
        onRename={vi.fn()}
        onShare={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText('Viewer')).toBeInTheDocument();
    expect(screen.getByText('Ansh Kedia')).toBeInTheDocument();
    expect(screen.queryByLabelText('Delete document')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Rename document')).not.toBeInTheDocument();
  });

  it('renders Restore and Delete permanently actions in Trash view', async () => {
    const user = userEvent.setup();
    const onRestore = vi.fn();
    const onDelete = vi.fn();
    const trashedDoc: DocumentItem = {
      ...sampleOwnedDoc,
      isDeleted: true,
      deletedAt: new Date().toISOString(),
    };

    render(
      <DocumentCard
        document={trashedDoc}
        isTrashView
        onOpen={vi.fn()}
        onRename={vi.fn()}
        onShare={vi.fn()}
        onDelete={onDelete}
        onRestore={onRestore}
      />
    );

    expect(screen.getByText('In Trash')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Restore document'));
    expect(onRestore).toHaveBeenCalledWith(trashedDoc);

    await user.click(screen.getByLabelText('Delete permanently'));
    expect(onDelete).toHaveBeenCalledWith(trashedDoc);
  });
});
