import { useEffect, useState } from 'react';
import { Search, UserPlus, X, Trash2, Crown } from 'lucide-react';
import { toast } from 'sonner';
import { DocumentItem, SharePermission, User } from '../../types';
import { userService } from '../../services/userService';
import { documentService } from '../../services/documentService';
import { getApiErrorMessage } from '../../services/api';
import { UserAvatar } from '../common/UserAvatar';

interface ShareModalProps {
  document: DocumentItem | null;
  onClose: () => void;
  onUpdated: (updatedDoc: DocumentItem) => void;
}

export function ShareModal({ document, onClose, onUpdated }: ShareModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [permission, setPermission] = useState<SharePermission>('editor');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const isOwner = document?.role === 'owner';

  useEffect(() => {
    if (!document || !isOwner) return;

    const trimmed = searchQuery.trim();
    if (!trimmed || (selectedUser && selectedUser.email === trimmed)) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const users = await userService.searchByEmail(trimmed);
        setSearchResults(users);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedUser, document, isOwner]);

  if (!document) return null;

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;

    const emailToShare = selectedUser?.email || searchQuery.trim();
    if (!emailToShare) {
      toast.error('Please search and select a user by email');
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await documentService.share(document._id, {
        ...(selectedUser ? { userId: selectedUser._id } : { email: emailToShare }),
        permission,
      });
      onUpdated(updated);
      setSearchQuery('');
      setSelectedUser(null);
      setSearchResults([]);
      toast.success(`Shared with ${selectedUser?.name || emailToShare} as ${permission}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to share document'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePermissionChange = async (userId: string, nextPermission: SharePermission) => {
    setBusyUserId(userId);
    try {
      const updated = await documentService.updateSharePermission(
        document._id,
        userId,
        nextPermission
      );
      onUpdated(updated);
      toast.success('Updated collaborator permission');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update permission'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRemoveCollaborator = async (userId: string, name: string) => {
    setBusyUserId(userId);
    try {
      const updated = await documentService.removeShare(document._id, userId);
      onUpdated(updated);
      toast.success(`Removed ${name} from document`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove collaborator'));
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-900">
              Share "{document.title}"
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isOwner
                ? 'Invite registered collaborators as Editor or Viewer.'
                : 'View who has access to this document.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close sharing modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isOwner && (
          <form onSubmit={handleShare} className="mt-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSelectedUser(null);
                  }}
                  placeholder="Search user by email..."
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />

                {searchQuery.trim() && !selectedUser && (searchResults.length > 0 || isSearching) && (
                  <div className="absolute right-0 left-0 z-10 mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                    {isSearching ? (
                      <div className="px-3 py-2 text-xs text-slate-500">Searching users...</div>
                    ) : (
                      searchResults.map((candidate) => (
                        <button
                          key={candidate._id}
                          type="button"
                          onClick={() => {
                            setSelectedUser(candidate);
                            setSearchQuery(candidate.email);
                            setSearchResults([]);
                          }}
                          className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50"
                        >
                          <UserAvatar name={candidate.name} avatar={candidate.avatar} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-800">
                              {candidate.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">{candidate.email}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as SharePermission)}
                aria-label="Permission level"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>

              <button
                type="submit"
                disabled={isSubmitting || !searchQuery.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                {isSubmitting ? 'Sharing...' : 'Share'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            People with access
          </h3>
          <div className="mt-2.5 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {/* Owner row */}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar name={document.owner.name} avatar={document.owner.avatar} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {document.owner.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{document.owner.email}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                <Crown className="h-3 w-3 text-amber-500" />
                Owner
              </span>
            </div>

            {/* Collaborators */}
            {document.sharedWith.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                Not shared with anyone yet.
              </div>
            ) : (
              document.sharedWith.map((entry) => (
                <div
                  key={entry.user._id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar name={entry.user.name} avatar={entry.user.avatar} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {entry.user.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">{entry.user.email}</p>
                    </div>
                  </div>

                  {isOwner ? (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={entry.permission}
                        disabled={busyUserId === entry.user._id}
                        onChange={(e) =>
                          handlePermissionChange(
                            entry.user._id,
                            e.target.value as SharePermission
                          )
                        }
                        aria-label={`Change permission for ${entry.user.name}`}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyUserId === entry.user._id}
                        onClick={() => handleRemoveCollaborator(entry.user._id, entry.user.name)}
                        className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        title="Remove access"
                        aria-label={`Remove ${entry.user.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                      {entry.permission}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
