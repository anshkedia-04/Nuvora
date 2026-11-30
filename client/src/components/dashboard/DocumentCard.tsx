import { useState } from 'react';
import {
  FileText,
  Users,
  Lock,
  Pencil,
  Trash2,
  Share2,
  Eye,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { DocumentItem } from '../../types';
import { formatRelativeDate } from '../../utils/formatDate';
import { extractDocumentPreview } from '../../utils/extractTextPreview';
import { UserAvatar } from '../common/UserAvatar';

interface DocumentCardProps {
  document: DocumentItem;
  isTrashView?: boolean;
  onOpen: (id: string) => void;
  onRename: (id: string, newTitle: string) => Promise<void>;
  onShare: (doc: DocumentItem) => void;
  onDelete: (doc: DocumentItem) => void;
  onRestore?: (doc: DocumentItem) => void;
}

export function DocumentCard({
  document,
  isTrashView = false,
  onOpen,
  onRename,
  onShare,
  onDelete,
  onRestore,
}: DocumentCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(document.title);
  const [isSavingTitle, setIsSavingTitle] = useState(false);

  const isOwner = document.role === 'owner';
  const isSharedWithOthers = document.sharedWith.length > 0;
  const preview = extractDocumentPreview(document.content);

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === document.title) {
      setDraftTitle(document.title);
      setIsRenaming(false);
      return;
    }

    setIsSavingTitle(true);
    try {
      await onRename(document._id, trimmed);
      setIsRenaming(false);
    } finally {
      setIsSavingTitle(false);
    }
  };

  const renderRoleBadge = () => {
    if (isTrashView) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700">
          <Trash2 className="h-3 w-3" />
          In Trash
        </span>
      );
    }

    if (isOwner) {
      if (isSharedWithOthers) {
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
            <Users className="h-3 w-3" />
            Shared ({document.sharedWith.length})
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
          <Lock className="h-3 w-3" />
          Private
        </span>
      );
    }

    if (document.role === 'editor') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F5EA] px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
          <Pencil className="h-3 w-3" />
          Editor
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF3DC] px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
        <Eye className="h-3 w-3" />
        Viewer
      </span>
    );
  };

  return (
    <div
      onClick={() => {
        if (!isRenaming && !isTrashView) onOpen(document._id);
      }}
      className={`group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition-all duration-150 ${
        isTrashView
          ? 'opacity-95'
          : 'cursor-pointer hover:border-slate-300 hover:shadow-md hover:shadow-slate-200/50'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isTrashView
                ? 'bg-slate-100 text-slate-500'
                : 'bg-[#141517] text-white'
            }`}
          >
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div className="flex items-center gap-1">{renderRoleBadge()}</div>
        </div>

        <div className="mt-3.5">
          {isRenaming ? (
            <form
              onSubmit={handleRenameSubmit}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                autoFocus
                maxLength={200}
                className="w-full rounded-lg border border-slate-400 bg-white px-2.5 py-1 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={isSavingTitle}
                className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-50"
                title="Save title"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(document.title);
                  setIsRenaming(false);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                title="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <h3 className="line-clamp-1 text-sm font-semibold text-[#141517]">
              {document.title}
            </h3>
          )}

          <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-500">
            {preview}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <UserAvatar name={document.owner.name} avatar={document.owner.avatar} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-slate-700">
              {isOwner ? 'You' : document.owner.name}
            </p>
            <p className="text-[11px] text-slate-400">
              {isTrashView && document.deletedAt
                ? `Trashed ${formatRelativeDate(document.deletedAt)}`
                : `Updated ${formatRelativeDate(document.updatedAt)}`}
            </p>
          </div>
        </div>

        {isOwner && !isRenaming && (
          <div
            className={`flex items-center gap-0.5 transition-opacity ${
              isTrashView ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {isTrashView ? (
              <>
                <button
                  type="button"
                  onClick={() => onRestore?.(document)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#EBF4FF] px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-blue-100"
                  title="Restore document"
                  aria-label="Restore document"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(document)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Delete permanently"
                  aria-label="Delete permanently"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(document.title);
                    setIsRenaming(true);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title="Rename document"
                  aria-label="Rename document"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onShare(document)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EBF4FF] hover:text-blue-600"
                  title="Share document"
                  aria-label="Share document"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(document)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Move to Trash"
                  aria-label="Delete document"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
