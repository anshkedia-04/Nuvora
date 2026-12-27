import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Plus,
  Upload,
  Search,
  FileText,
  Users,
  Clock,
  LayoutGrid,
  Trash2,
  LogOut,
  Menu,
  X,
  AlertCircle,
  RefreshCw,
  Pencil,
  Share2,
  Sparkles,
  ChevronDown,
  Eye,
  Lock,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useDocumentStore } from '../store/documentStore';
import { DocumentFilter, DocumentItem } from '../types';
import { getApiErrorMessage } from '../services/api';
import { formatRelativeDate } from '../utils/formatDate';
import { extractDocumentPreview } from '../utils/extractTextPreview';
import { UserAvatar } from '../components/common/UserAvatar';
import { DocumentCard } from '../components/dashboard/DocumentCard';
import { ImportModal } from '../components/dashboard/ImportModal';
import { ShareModal } from '../components/sharing/ShareModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { NotificationBell } from '../components/common/NotificationBell';

const NAV_ITEMS: Array<{
  id: DocumentFilter;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'Overview', shortLabel: 'All', icon: LayoutGrid },
  { id: 'owned', label: 'My Documents', shortLabel: 'My Docs', icon: FileText },
  { id: 'shared', label: 'Shared With Me', shortLabel: 'Shared', icon: Users },
  { id: 'recent', label: 'Recent', shortLabel: 'Recent', icon: Clock },
  { id: 'trash', label: 'Trash', shortLabel: 'Trash', icon: Trash2 },
];

const PASTEL_STYLES = [
  'bg-[#EDE9FE] hover:bg-[#E5DFFD]',
  'bg-[#E5F5EA] hover:bg-[#DAF0E1]',
  'bg-[#FBF3DC] hover:bg-[#F7ECCB]',
];

function countWordsInDoc(doc: DocumentItem): number {
  const preview = extractDocumentPreview(doc.content, 5000);
  if (!preview || preview === 'Empty document') return 0;
  return preview.trim().split(/\s+/).length;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const {
    documents,
    isLoading,
    error,
    filter,
    searchQuery,
    setFilter,
    setSearchQuery,
    fetchDocuments,
    createDocument,
    importDocument,
    renameDocument,
    deleteDocument,
    restoreDocument,
    upsertDocument,
    reset,
  } = useDocumentStore();

  const [isCreating, setIsCreating] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const isTrashView = filter === 'trash';

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDocuments(filter, searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [filter, searchQuery, fetchDocuments]);

  const handleCreateDocument = async (openAiOnStart = false) => {
    setIsCreating(true);
    try {
      const doc = await createDocument('Untitled Document');
      toast.success('Document created');
      navigate(`/documents/${doc._id}${openAiOnStart ? '?ai=1' : ''}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create document'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const doc = await importDocument(file);
      toast.success(`Imported "${doc.title}"`);
      navigate(`/documents/${doc._id}`);
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Failed to import file'));
    }
  };

  const handleRename = async (id: string, newTitle: string) => {
    try {
      await renameDocument(id, newTitle);
      toast.success('Document renamed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to rename document'));
      throw err;
    }
  };

  const handleRestore = async (doc: DocumentItem) => {
    try {
      await restoreDocument(doc._id);
      toast.success(`Restored "${doc.title}"`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to restore document'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteDocument(deleteTarget._id, isTrashView);
      toast.success(
        isTrashView
          ? `Permanently deleted "${deleteTarget.title}"`
          : `Moved "${deleteTarget.title}" to Trash`
      );
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete document'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = () => {
    reset();
    logout();
    navigate('/login');
  };

  const ownedDocs = useMemo(() => documents.filter((d) => d.role === 'owner'), [documents]);
  const sharedDocs = useMemo(() => documents.filter((d) => d.role !== 'owner'), [documents]);
  const topThreeDocs = useMemo(() => documents.slice(0, 3), [documents]);
  const totalWords = useMemo(
    () => documents.reduce((acc, doc) => acc + countWordsInDoc(doc), 0),
    [documents]
  );

  const isOverviewBento = filter === 'all' && !searchQuery.trim() && !isLoading && !error;
  const pageTitle = NAV_ITEMS.find((item) => item.id === filter)?.label || 'Overview';

  const shortDisplayName = user?.name
    ? (() => {
        const parts = user.name.trim().split(/\s+/);
        return parts.length > 1 ? `${parts[0]} ${parts[1].charAt(0)}.` : parts[0];
      })()
    : 'Account';

  const renderRolePill = (doc: DocumentItem) => {
    if (doc.role === 'owner') {
      if (doc.sharedWith.length > 0) {
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF4FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
            <Users className="h-3 w-3" />
            Shared ({doc.sharedWith.length})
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
    if (doc.role === 'editor') {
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
    <div className="min-h-screen bg-[#EAF2FF] sm:p-4 lg:p-6">
      {/* Dark Outer Shell matching Reference UI */}
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col overflow-hidden bg-[#141517] shadow-2xl sm:min-h-[calc(100vh-3rem)] sm:flex-row sm:rounded-[30px]">
        {/* Desktop Charcoal Icon Rail */}
        <aside className="hidden w-[78px] shrink-0 flex-col items-center justify-between py-6 sm:flex">
          <button
            type="button"
            onClick={() => setFilter('all')}
            title="Nuvora Overview"
            className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-xs transition-transform hover:scale-105"
          >
            <img
              src="/nuvora-logo.jpg"
              alt="Nuvora"
              className="h-full w-full rounded-lg object-contain"
            />
          </button>

          <nav className="flex flex-col items-center gap-3" aria-label="Document views">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all focus:outline-none ${
                    active
                      ? 'bg-white/15 text-white ring-1 ring-white/25'
                      : 'text-zinc-500 hover:bg-white/8 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-white/8 hover:text-white"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex sm:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 flex w-64 flex-col justify-between bg-[#141517] p-5 text-white">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5">
                      <img
                        src="/nuvora-logo.jpg"
                        alt="Nuvora"
                        className="h-full w-full rounded-lg object-contain"
                      />
                    </div>
                    <span className="font-bold tracking-tight">Nuvora</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1 text-zinc-400 hover:text-white"
                    aria-label="Close navigation"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav className="mt-6 space-y-1.5" aria-label="Mobile document views">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = filter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setFilter(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                          active
                            ? 'bg-white/14 text-white'
                            : 'text-zinc-400 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-zinc-400 hover:bg-white/8 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </aside>
          </div>
        )}

        {/* Crisp White Inner Workspace Canvas */}
        <div className="flex min-w-0 flex-1 flex-col bg-white sm:my-2.5 sm:mr-2.5 sm:rounded-[24px]">
          {/* Top Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-4 sm:px-8 sm:pt-7">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 sm:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#141517]">{pageTitle}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Search Pill */}
              {searchOpen || searchQuery ? (
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search docs..."
                    autoFocus
                    className="w-44 rounded-full border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none sm:w-56"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  title="Search documents"
                  aria-label="Search documents"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <Search className="h-4 w-4" />
                </button>
              )}

              {/* Circular Import Trigger */}
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                title="Import Document (.docx, .pdf, .md, .txt, .html, .json, .csv)"
                aria-label="Import Document"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Upload className="h-4 w-4" />
              </button>

              {/* Notification Bell */}
              <NotificationBell />

              {/* Primary Dark Pill Create Button */}
              <button
                type="button"
                onClick={() => void handleCreateDocument(false)}
                disabled={isCreating}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#141517] px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {isCreating ? 'Creating...' : 'Create New'}
                </span>
                <span className="sm:hidden">New</span>
              </button>

              {/* User Profile Pill */}
              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-3 pl-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                  >
                    <UserAvatar name={user.name} avatar={user.avatar} size="sm" />
                    <span className="hidden md:inline">{shortDisplayName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-xs font-semibold text-slate-900">{user.name}</p>
                        <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </header>

          {/* Workspace Body */}
          <main className="flex-1 overflow-y-auto px-5 pb-8 sm:px-8">
            {isLoading ? (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="h-10 w-10 rounded-xl bg-slate-200/70" />
                    <div className="mt-4 h-4 w-3/4 rounded bg-slate-200/70" />
                    <div className="mt-2 h-3 w-full rounded bg-slate-200/70" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/30 p-10 text-center">
                <AlertCircle className="h-8 w-8 text-red-500" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Could not load documents
                </h2>
                <p className="mt-1 text-sm text-slate-500">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchDocuments(filter, searchQuery)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Try Again
                </button>
              </div>
            ) : isOverviewBento && documents.length > 0 ? (
              <div className="mt-2 space-y-7">
                {/* TOP BENTO ROW */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Soft Ice Blue Workspace Card */}
                  <section className="lg:col-span-5">
                    <h2 className="mb-3 text-base font-bold text-[#141517]">Workspace</h2>
                    <div className="relative flex min-h-[210px] flex-col justify-between overflow-hidden rounded-2xl bg-[#EBF4FF] p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-2xl font-bold tracking-tight text-[#141517]">
                            {documents.length}{' '}
                            {documents.length === 1 ? 'Document' : 'Documents'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {ownedDocs.length} owned · {sharedDocs.length} shared with you
                          </p>
                        </div>

                        <span className="rounded-full bg-[#141517] px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                          {totalWords.toLocaleString()} words
                        </span>
                      </div>

                      {/* Subtle Sparkline Wave */}
                      <div className="my-2">
                        <svg
                          viewBox="0 0 360 68"
                          className="h-16 w-full overflow-visible"
                          aria-hidden="true"
                        >
                          <path
                            d="M0,48 C35,44 55,34 85,38 C115,42 135,28 165,30 C195,32 220,18 250,24 C275,29 295,12 320,18 C338,22 348,26 360,20"
                            fill="none"
                            stroke="#60A5FA"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                          <circle cx="250" cy="24" r="4.5" fill="#3B82F6" stroke="#fff" strokeWidth="2" />
                        </svg>
                      </div>

                      {/* Filter Chips */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {NAV_ITEMS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setFilter(item.id)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              filter === item.id
                                ? 'bg-white text-[#141517] shadow-xs'
                                : 'text-slate-500 hover:bg-white/60 hover:text-slate-800'
                            }`}
                          >
                            {item.shortLabel.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Right: 3 Pastel Highlight Cards */}
                  <section className="lg:col-span-7">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#141517]">Recent Documents</h2>
                      <button
                        type="button"
                        onClick={() => setIsImportOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Import File
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      {topThreeDocs.map((doc, idx) => (
                        <div
                          key={doc._id}
                          onClick={() => navigate(`/documents/${doc._id}`)}
                          className={`group flex min-h-[210px] cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all ${
                            PASTEL_STYLES[idx % PASTEL_STYLES.length]
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="line-clamp-2 text-base font-bold leading-snug text-[#141517]">
                                {doc.title}
                              </h3>
                              {doc.role === 'owner' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareDoc(doc);
                                  }}
                                  aria-label={`Quick share ${doc.title}`}
                                  title="Share document"
                                  className="rounded-lg p-1 text-slate-500 opacity-70 hover:bg-white/70 hover:text-slate-900 group-hover:opacity-100"
                                >
                                  <Share2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-600">
                              {formatRelativeDate(doc.updatedAt)}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#141517] shadow-xs">
                              <FileText className="h-4.5 w-4.5" />
                            </div>
                            <span className="text-xs font-semibold text-slate-700 capitalize">
                              {doc.role === 'owner'
                                ? doc.sharedWith.length > 0
                                  ? `Shared (${doc.sharedWith.length})`
                                  : 'Private'
                                : doc.role}
                            </span>
                          </div>
                        </div>
                      ))}

                      {topThreeDocs.length < 3 &&
                        Array.from({ length: 3 - topThreeDocs.length }).map((_, emptyIdx) => (
                          <button
                            key={`empty-${emptyIdx}`}
                            type="button"
                            onClick={() => void handleCreateDocument(false)}
                            className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-4 text-center transition-colors hover:border-slate-300 hover:bg-slate-100/70"
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs">
                              <Plus className="h-5 w-5" />
                            </div>
                            <span className="text-xs font-semibold text-slate-700">
                              New Document
                            </span>
                          </button>
                        ))}
                    </div>
                  </section>
                </div>

                {/* BOTTOM ROW */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Clean Document Table */}
                  <section className="lg:col-span-8">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[#141517]">
                        All Documents ({documents.length})
                      </h2>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFilter('owned')}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          My Documents ({ownedDocs.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilter('shared')}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Shared With Me ({sharedDocs.length})
                        </button>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                      <div className="hidden grid-cols-12 border-b border-slate-100 px-4 py-2.5 text-[11px] font-medium text-slate-400 sm:grid">
                        <div className="col-span-5">Document</div>
                        <div className="col-span-3">Access</div>
                        <div className="col-span-2">Updated</div>
                        <div className="col-span-2 text-right">Actions</div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {documents.map((doc) => (
                          <div
                            key={doc._id}
                            onClick={() => navigate(`/documents/${doc._id}`)}
                            className="group grid cursor-pointer grid-cols-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50/90 sm:grid-cols-12"
                          >
                            <div className="flex min-w-0 items-center gap-3 sm:col-span-5">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#141517] text-white">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#141517]">
                                  {doc.title}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">
                                  {doc.role === 'owner' ? 'Owned by You' : `By ${doc.owner.name}`}
                                </p>
                              </div>
                            </div>

                            <div className="sm:col-span-3">{renderRolePill(doc)}</div>

                            <div className="text-xs font-medium text-slate-600 sm:col-span-2">
                              {formatRelativeDate(doc.updatedAt)}
                            </div>

                            <div
                              className="flex items-center justify-end gap-1 sm:col-span-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {doc.role === 'owner' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setShareDoc(doc)}
                                    title="Share document"
                                    aria-label="Share document"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-[#EBF4FF] hover:text-blue-600"
                                  >
                                    <Share2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(doc)}
                                    title="Move to Trash"
                                    aria-label="Delete document"
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-400">Open</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Right: Charcoal AI Assistant Promo Card */}
                  <section className="lg:col-span-4">
                    <div className="relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-2xl bg-[#141517] p-6 text-white">
                      {/* Decorative Subtle Wireframe Cards */}
                      <div
                        className="pointer-events-none absolute -right-6 -bottom-8 h-36 w-44 rotate-[-12deg] rounded-2xl border border-white/12"
                        aria-hidden="true"
                      />
                      <div
                        className="pointer-events-none absolute -right-2 -bottom-12 h-36 w-44 rotate-[-4deg] rounded-2xl border border-white/8"
                        aria-hidden="true"
                      />

                      <div className="relative z-10">
                        <h3 className="text-2xl font-bold leading-snug tracking-tight">
                          Write{' '}
                          <span className="inline-block -rotate-3 rounded-full border border-white/50 px-2.5 py-0.5 text-xl font-semibold">
                            smarter
                          </span>{' '}
                          with Groq AI!
                        </h3>
                        <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                          Draft structured proposals, rewrite paragraphs, summarize notes, and ask
                          questions directly inside any document.
                        </p>
                      </div>

                      <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleCreateDocument(true)}
                          disabled={isCreating}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#CFE4FF] px-5 py-2.5 text-xs font-bold text-[#141517] transition-colors hover:bg-[#BBD7FC] disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Start AI Draft
                        </button>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            ) : documents.length === 0 ? (
              <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4FF] text-[#141517]">
                  {isTrashView ? <Trash2 className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">
                  {searchQuery.trim()
                    ? 'No matching documents'
                    : isTrashView
                      ? 'Trash is empty'
                      : filter === 'shared'
                        ? 'No shared documents yet'
                        : 'No documents yet'}
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {searchQuery.trim()
                    ? `No documents matched "${searchQuery}". Try another search term.`
                    : isTrashView
                      ? 'Documents you move to Trash will appear here until restored or permanently deleted.'
                      : filter === 'shared'
                        ? 'Documents shared with you by teammates will appear here.'
                        : 'Create a blank document or import a .txt, .md, .html, .docx, .pdf, .json, or .csv file.'}
                </p>
                {filter !== 'shared' && !isTrashView && !searchQuery.trim() && (
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCreateDocument(false)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#141517] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Plus className="h-4 w-4" />
                      Create New Document
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsImportOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Upload className="h-4 w-4" />
                      Import Document
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Filtered / Search / Trash Card Grid */
              <section className="mt-2">
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-xs font-medium text-slate-500">
                    Showing {documents.length}{' '}
                    {documents.length === 1 ? 'document' : 'documents'}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {documents.map((doc) => (
                    <DocumentCard
                      key={doc._id}
                      document={doc}
                      isTrashView={isTrashView}
                      onOpen={(id) => navigate(`/documents/${id}`)}
                      onRename={handleRename}
                      onShare={(d) => setShareDoc(d)}
                      onDelete={(d) => setDeleteTarget(d)}
                      onRestore={handleRestore}
                    />
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImportFile}
      />

      <ShareModal
        document={shareDoc}
        onClose={() => setShareDoc(null)}
        onUpdated={(updated) => {
          setShareDoc(updated);
          upsertDocument(updated);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={isTrashView ? 'Delete document permanently?' : 'Move document to Trash?'}
        description={
          deleteTarget
            ? isTrashView
              ? `Are you sure you want to permanently delete "${deleteTarget.title}"? This action cannot be undone.`
              : `"${deleteTarget.title}" will be moved to Trash. You can restore it anytime from the Trash tab.`
            : ''
        }
        confirmLabel={isTrashView ? 'Delete Forever' : 'Move to Trash'}
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
