import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Search, Trash2, UserPlus, X } from 'lucide-react-native';
import { DocumentItem, SharePermission, User } from '../../types';
import { userService } from '../../services/userService';
import { documentService } from '../../services/documentService';
import { getApiErrorMessage } from '../../services/api';
import { COLORS, SHADOWS } from '../../theme/colors';
import { useTheme } from '../../store/themeStore';
import { UserAvatar } from '../common/UserAvatar';
import { useToast } from '../common/ToastProvider';

interface ShareModalProps {
  visible: boolean;
  doc: DocumentItem | null;
  onClose: () => void;
  onUpdated: (doc: DocumentItem) => void;
}

export function ShareModal({ visible, doc, onClose, onUpdated }: ShareModalProps) {
  const toast = useToast();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [permission, setPermission] = useState<SharePermission>('editor');
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const canManage = doc?.role === 'owner';

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setResults([]);
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 2 || !canManage) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const users = await userService.searchByEmail(trimmed);
        const existingIds = new Set([
          doc?.owner?._id,
          ...(doc?.sharedWith || []).map((s) => s.user?._id),
        ]);
        setResults(users.filter((u) => !existingIds.has(u._id)));
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [query, visible, doc, canManage]);

  if (!doc) return null;

  const handleInvite = async (target: { userId?: string; email?: string }) => {
    setIsSubmitting(true);
    try {
      const updated = await documentService.share(doc._id, { ...target, permission });
      onUpdated(updated);
      setQuery('');
      setResults([]);
      toast.success('Collaborator added');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to share document'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePermissionToggle = async (userId: string, nextPerm: SharePermission) => {
    setBusyUserId(userId);
    try {
      const updated = await documentService.updateSharePermission(doc._id, userId, nextPerm);
      onUpdated(updated);
      toast.success('Permission updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update permission'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRemove = async (userId: string) => {
    setBusyUserId(userId);
    try {
      const updated = await documentService.removeShare(doc._id, userId);
      onUpdated(updated);
      toast.success('Collaborator removed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove collaborator'));
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>Share Document</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
                {doc.title}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {canManage ? (
            <View style={styles.inviteSection}>
              <View style={[styles.searchRow, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <Search size={16} color={colors.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search by email or name..."
                  placeholderTextColor={colors.textLight}
                  value={query}
                  onChangeText={setQuery}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                {isSearching ? <ActivityIndicator size="small" color={colors.primary} /> : null}
              </View>

              <View style={styles.permRow}>
                <Text style={[styles.permLabel, { color: colors.textSecondary }]}>Access level:</Text>
                <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
                  {(['editor', 'viewer'] as SharePermission[]).map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.segBtn, permission === p && { backgroundColor: colors.surface, ...SHADOWS.sm }]}
                      onPress={() => setPermission(p)}
                    >
                      <Text
                        style={[styles.segText, { color: permission === p ? colors.primary : colors.textMuted }]}
                      >
                        {p === 'editor' ? 'Editor' : 'Viewer'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {query.includes('@') && results.length === 0 && !isSearching ? (
                  <TouchableOpacity
                    style={[styles.inviteEmailBtn, { backgroundColor: colors.primary }]}
                    onPress={() => handleInvite({ email: query.trim() })}
                    disabled={isSubmitting}
                  >
                    <UserPlus size={14} color={COLORS.white} />
                    <Text style={styles.inviteEmailText}>Invite</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {results.length > 0 ? (
                <View style={[styles.resultsBox, { borderColor: colors.border }]}>
                  {results.map((u) => (
                    <TouchableOpacity
                      key={u._id}
                      style={[styles.resultRow, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}
                      onPress={() => handleInvite({ userId: u._id })}
                      disabled={isSubmitting}
                    >
                      <UserAvatar name={u.name} avatar={u.avatar} size={32} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.personName, { color: colors.text }]}>{u.name}</Text>
                        <Text style={[styles.personEmail, { color: colors.textMuted }]}>{u.email}</Text>
                      </View>
                      <View style={[styles.addChip, { backgroundColor: colors.primaryLight }]}>
                        <UserPlus size={13} color={colors.primary} />
                        <Text style={[styles.addChipText, { color: colors.primary }]}>Add</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <View style={[styles.readOnlyNote, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[styles.readOnlyNoteText, { color: colors.textSecondary }]}>
                Only the document owner can invite or change collaborator permissions.
              </Text>
            </View>
          )}

          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>People with access</Text>
          <ScrollView style={styles.peopleList} contentContainerStyle={{ gap: 10 }}>
            <View style={styles.personRow}>
              <UserAvatar name={doc.owner?.name} avatar={doc.owner?.avatar} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.personName, { color: colors.text }]}>{doc.owner?.name}</Text>
                <Text style={[styles.personEmail, { color: colors.textMuted }]}>{doc.owner?.email}</Text>
              </View>
              <View style={[styles.ownerBadge, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.ownerBadgeText, { color: colors.primaryDark }]}>Owner</Text>
              </View>
            </View>

            {(doc.sharedWith || []).map((entry) => {
              const u = entry.user;
              const isBusy = busyUserId === u._id;
              return (
                <View key={u._id} style={styles.personRow}>
                  <UserAvatar name={u?.name} avatar={u?.avatar} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.personName, { color: colors.text }]}>{u?.name}</Text>
                    <Text style={[styles.personEmail, { color: colors.textMuted }]}>{u?.email}</Text>
                  </View>

                  {isBusy ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : canManage ? (
                    <View style={styles.manageRow}>
                      <TouchableOpacity
                        style={[styles.roleSwitchBtn, { backgroundColor: colors.surfaceAlt }]}
                        onPress={() =>
                          handlePermissionToggle(
                            u._id,
                            entry.permission === 'editor' ? 'viewer' : 'editor'
                          )
                        }
                      >
                        <Text style={[styles.roleSwitchText, { color: colors.text }]}>
                          {entry.permission === 'editor' ? 'Editor' : 'Viewer'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleRemove(u._id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Trash2 size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={[styles.permBadge, { backgroundColor: colors.surfaceAlt }]}>
                      <Text style={[styles.permBadgeText, { color: colors.textSecondary }]}>
                        {entry.permission === 'editor' ? 'Editor' : 'Viewer'}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}

            {(!doc.sharedWith || doc.sharedWith.length === 0) ? (
              <Text style={[styles.emptyText, { color: colors.textLight }]}>Not shared with anyone else yet.</Text>
            ) : null}
          </ScrollView>
        </View>
      </View>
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
    padding: 20,
    paddingBottom: 32,
    maxHeight: '85%',
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  inviteSection: {
    marginBottom: 16,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: COLORS.background,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  permLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 8,
    padding: 2,
  },
  segBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  segBtnActive: {
    backgroundColor: COLORS.white,
    ...SHADOWS.sm,
  },
  segText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  segTextActive: {
    color: COLORS.primary,
  },
  inviteEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  inviteEmailText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  resultsBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  addChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
  },
  readOnlyNote: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  readOnlyNoteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  peopleList: {
    maxHeight: 280,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  personName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  personEmail: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  ownerBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ownerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleSwitchBtn: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roleSwitchText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  permBadge: {
    backgroundColor: COLORS.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  permBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textLight,
    textAlign: 'center',
    paddingVertical: 14,
  },
});
