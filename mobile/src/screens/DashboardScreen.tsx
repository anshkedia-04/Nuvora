import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  AlertCircle,
  Clock,
  FileText,
  LayoutGrid,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { useDocumentStore } from '../store/documentStore';
import { useTheme } from '../store/themeStore';
import { DocumentFilter, DocumentItem, RootStackParamList } from '../types';
import { getApiErrorMessage } from '../services/api';
import { COLORS, SHADOWS } from '../theme/colors';
import { Logo } from '../components/common/Logo';
import { UserAvatar } from '../components/common/UserAvatar';
import { DocumentCard } from '../components/dashboard/DocumentCard';
import { ImportModal } from '../components/dashboard/ImportModal';
import { ShareModal } from '../components/sharing/ShareModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { useToast } from '../components/common/ToastProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'Dashboard'>;

const FILTER_ITEMS: Array<{
  id: DocumentFilter;
  label: string;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
}> = [
  { id: 'all', label: 'All', Icon: LayoutGrid },
  { id: 'owned', label: 'My Docs', Icon: FileText },
  { id: 'shared', label: 'Shared', Icon: Users },
  { id: 'recent', label: 'Recent', Icon: Clock },
  { id: 'trash', label: 'Trash', Icon: Trash2 },
];

export function DashboardScreen({ navigation }: Props) {
  const toast = useToast();
  const { colors, isDark, toggleTheme } = useTheme();
  const { user } = useAuthStore();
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
  } = useDocumentStore();

  const [isCreating, setIsCreating] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [menuDoc, setMenuDoc] = useState<DocumentItem | null>(null);
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [renameTarget, setRenameTarget] = useState<DocumentItem | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  const isTrashView = filter === 'trash';

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchDocuments(filter, searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [filter, searchQuery, fetchDocuments]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchDocuments(filter, searchQuery);
    setIsRefreshing(false);
  }, [fetchDocuments, filter, searchQuery]);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const doc = await createDocument('Untitled Document');
      navigation.navigate('DocumentEditor', { id: doc._id });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create document'));
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteDocument(deleteTarget._id, isTrashView);
      toast.success(isTrashView ? 'Document permanently deleted' : 'Moved to Trash');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Delete failed'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestore = async (doc: DocumentItem) => {
    try {
      await restoreDocument(doc._id);
      toast.success('Document restored');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Restore failed'));
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameTarget || !renameValue.trim()) return;
    setIsRenaming(true);
    try {
      await renameDocument(renameTarget._id, renameValue.trim());
      toast.success('Document renamed');
      setRenameTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Rename failed'));
    } finally {
      setIsRenaming(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Top Bar */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Logo size="sm" />
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
            onPress={() => void toggleTheme()}
            activeOpacity={0.7}
            accessibilityLabel="Toggle dark mode"
          >
            {isDark ? (
              <Sun size={18} color="#FBBF24" />
            ) : (
              <Moon size={18} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
            onPress={() => setIsImportOpen(true)}
            activeOpacity={0.7}
          >
            <Upload size={18} color={colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('Profile')}
            activeOpacity={0.8}
          >
            <UserAvatar name={user?.name} avatar={user?.avatar} size={36} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Search size={17} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search documents by title..."
            placeholderTextColor={colors.textLight}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={16} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={[styles.filterWrap, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
          keyboardShouldPersistTaps="handled"
        >
          {FILTER_ITEMS.map((item) => {
            const active = filter === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.borderStrong,
                  },
                ]}
                onPress={() => setFilter(item.id)}
                activeOpacity={0.75}
              >
                <item.Icon size={15} color={active ? COLORS.white : colors.textSecondary} />
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? COLORS.white : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      {isLoading && documents.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading documents...</Text>
        </View>
      ) : error && documents.length === 0 ? (
        <View style={styles.center}>
          <AlertCircle size={36} color={COLORS.danger} />
          <Text style={styles.errorTitle}>Could not load documents</Text>
          <Text style={styles.errorDesc}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => void fetchDocuments(filter, searchQuery)}
          >
            <RefreshCw size={15} color={COLORS.white} />
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={documents}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.primary}
            />
          }
          renderItem={({ item, index }) => (
            <DocumentCard
              doc={item}
              index={index}
              isTrash={isTrashView}
              onPress={() => navigation.navigate('DocumentEditor', { id: item._id })}
              onOpenMenu={() => setMenuDoc(item)}
              onRestore={() => void handleRestore(item)}
              onDeletePermanent={() => setDeleteTarget(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                {isTrashView ? (
                  <Trash2 size={28} color={COLORS.textMuted} />
                ) : (
                  <FileText size={28} color={COLORS.primary} />
                )}
              </View>
              <Text style={styles.emptyTitle}>
                {isTrashView
                  ? 'Trash is empty'
                  : searchQuery.trim()
                    ? 'No matching documents'
                    : 'No documents yet'}
              </Text>
              <Text style={styles.emptyDesc}>
                {isTrashView
                  ? 'Documents moved to Trash will appear here so you can restore them.'
                  : 'Create a new document or import a .docx, .pdf, .md, or .txt file.'}
              </Text>
              {!isTrashView ? (
                <View style={styles.emptyActions}>
                  <TouchableOpacity style={styles.emptyPrimaryBtn} onPress={handleCreate}>
                    <Plus size={16} color={COLORS.white} />
                    <Text style={styles.emptyPrimaryText}>New Document</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.emptySecondaryBtn}
                    onPress={() => setIsImportOpen(true)}
                  >
                    <Upload size={16} color={COLORS.primary} />
                    <Text style={styles.emptySecondaryText}>Import</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          }
        />
      )}

      {/* Floating New Document Button */}
      {!isTrashView ? (
        <TouchableOpacity
          style={styles.fab}
          onPress={handleCreate}
          disabled={isCreating}
          activeOpacity={0.85}
        >
          {isCreating ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Plus size={26} color={COLORS.white} />
          )}
        </TouchableOpacity>
      ) : null}

      {/* Card Action Menu Sheet */}
      <Modal
        visible={Boolean(menuDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuDoc(null)}
      >
        <TouchableOpacity
          style={[styles.sheetOverlay, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setMenuDoc(null)}
        >
          <View style={[styles.actionSheet, { backgroundColor: colors.surface }]}>
            <Text style={[styles.actionSheetTitle, { color: colors.text, borderBottomColor: colors.border }]} numberOfLines={1}>
              {menuDoc?.title}
            </Text>

            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => {
                const target = menuDoc;
                setMenuDoc(null);
                if (target) navigation.navigate('DocumentEditor', { id: target._id });
              }}
            >
              <FileText size={18} color={colors.text} />
              <Text style={[styles.actionItemText, { color: colors.text }]}>Open Document</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => {
                const target = menuDoc;
                setMenuDoc(null);
                if (target) navigation.navigate('DocumentEditor', { id: target._id, openAi: true });
              }}
            >
              <Sparkles size={18} color={colors.primary} />
              <Text style={[styles.actionItemText, { color: colors.primary }]}>Open with AI</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => {
                const target = menuDoc;
                setMenuDoc(null);
                if (target) setShareDoc(target);
              }}
            >
              <Share2 size={18} color={colors.text} />
              <Text style={[styles.actionItemText, { color: colors.text }]}>Share & Access</Text>
            </TouchableOpacity>

            {menuDoc?.role === 'owner' ? (
              <>
                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={() => {
                    const target = menuDoc;
                    setMenuDoc(null);
                    if (target) {
                      setRenameValue(target.title);
                      setRenameTarget(target);
                    }
                  }}
                >
                  <Pencil size={18} color={colors.text} />
                  <Text style={[styles.actionItemText, { color: colors.text }]}>Rename</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionItem}
                  onPress={() => {
                    const target = menuDoc;
                    setMenuDoc(null);
                    if (target) setDeleteTarget(target);
                  }}
                >
                  <Trash2 size={18} color={colors.danger} />
                  <Text style={[styles.actionItemText, { color: colors.danger }]}>
                    Move to Trash
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Rename Modal */}
      <Modal
        visible={Boolean(renameTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameTarget(null)}
      >
        <View style={[styles.dialogOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.dialogCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>Rename Document</Text>
            <TextInput
              style={[styles.dialogInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Document title"
              placeholderTextColor={colors.textLight}
              autoFocus
            />
            <View style={styles.dialogActions}>
              <TouchableOpacity
                style={[styles.dialogCancel, { backgroundColor: colors.surfaceAlt }]}
                onPress={() => setRenameTarget(null)}
              >
                <Text style={[styles.dialogCancelText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogSave, { backgroundColor: colors.primary }]}
                onPress={handleRenameSubmit}
                disabled={isRenaming || !renameValue.trim()}
              >
                {isRenaming ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.dialogSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Import Modal */}
      <ImportModal
        visible={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={async (file) => {
          const doc = await importDocument(file);
          toast.success(`Imported "${doc.title}"`);
          navigation.navigate('DocumentEditor', { id: doc._id });
        }}
      />

      {/* Share Modal */}
      <ShareModal
        visible={Boolean(shareDoc)}
        doc={shareDoc}
        onClose={() => setShareDoc(null)}
        onUpdated={(updated) => {
          setShareDoc(updated);
          upsertDocument(updated);
        }}
      />

      {/* Delete Confirm */}
      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={isTrashView ? 'Delete permanently?' : 'Move to Trash?'}
        description={
          isTrashView
            ? `"${deleteTarget?.title}" will be permanently deleted and cannot be recovered.`
            : `"${deleteTarget?.title}" will be moved to Trash. You can restore it anytime.`
        }
        confirmLabel={isTrashView ? 'Delete Forever' : 'Move to Trash'}
        isDanger
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  filterWrap: {
    flexShrink: 0,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  filterTextActive: {
    color: COLORS.white,
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
  },
  center: {
    flex: 1,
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
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  errorDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 6,
  },
  retryText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  emptyPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyPrimaryText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  emptySecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptySecondaryText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.lg,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  actionSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 34,
    gap: 4,
    ...SHADOWS.lg,
  },
  actionSheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 4,
  },
  actionItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 6,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  profileEmail: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.danger,
  },
  dialogOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.lg,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  dialogInput: {
    height: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  dialogCancel: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceAlt,
  },
  dialogCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dialogSave: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  dialogSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
});
