import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Eye,
  Lock,
  MoreVertical,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react-native';
import { DocumentItem } from '../../types';
import { getPastelCards, SHADOWS } from '../../theme/colors';
import { useTheme } from '../../store/themeStore';
import { extractDocumentPreview, countWordsInDoc } from '../../utils/extractTextPreview';
import { formatRelativeDate } from '../../utils/formatDate';
import { UserAvatar } from '../common/UserAvatar';

interface DocumentCardProps {
  doc: DocumentItem;
  index: number;
  isTrash?: boolean;
  onPress: () => void;
  onOpenMenu: () => void;
  onRestore?: () => void;
  onDeletePermanent?: () => void;
}

export function DocumentCard({
  doc,
  index,
  isTrash = false,
  onPress,
  onOpenMenu,
  onRestore,
  onDeletePermanent,
}: DocumentCardProps) {
  const { colors } = useTheme();
  const preview = extractDocumentPreview(doc.content, 110);
  const wordCount = countWordsInDoc(doc.content);
  const isShared = doc.sharedWith && doc.sharedWith.length > 0;
  const pastelCards = getPastelCards(colors);
  const accentBg = pastelCards[index % pastelCards.length];

  const roleBadge =
    doc.role === 'owner'
      ? { label: 'Owner', bg: colors.cardRoleOwnerBg, color: colors.cardRoleOwnerText, Icon: Lock }
      : doc.role === 'editor'
        ? { label: 'Editor', bg: colors.cardRoleEditorBg, color: colors.cardRoleEditorText, Icon: Users }
        : { label: 'Viewer', bg: colors.cardRoleViewerBg, color: colors.cardRoleViewerText, Icon: Eye };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      onPress={isTrash ? undefined : onPress}
      activeOpacity={isTrash ? 1 : 0.85}
    >
      <View style={[styles.topBar, { backgroundColor: accentBg }]}>
        <View style={styles.topRow}>
          <View style={[styles.rolePill, { backgroundColor: roleBadge.bg }]}>
            <roleBadge.Icon size={11} color={roleBadge.color} />
            <Text style={[styles.roleText, { color: roleBadge.color }]}>{roleBadge.label}</Text>
          </View>
          {isShared && !isTrash ? (
            <View style={[styles.sharedPill, { backgroundColor: colors.sharedPillBg }]}>
              <Users size={11} color={colors.textSecondary} />
              <Text style={[styles.sharedText, { color: colors.textSecondary }]}>
                {doc.sharedWith.length}
              </Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }} />
          {!isTrash ? (
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={onOpenMenu}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MoreVertical size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {doc.title || 'Untitled Document'}
        </Text>
      </View>

      <View style={styles.body}>
        <Text style={[styles.preview, { color: colors.textSecondary }]} numberOfLines={2}>
          {preview}
        </Text>

        <View style={styles.footer}>
          <View style={styles.ownerRow}>
            <UserAvatar name={doc.owner?.name} avatar={doc.owner?.avatar} size={22} />
            <Text style={[styles.ownerName, { color: colors.textMuted }]} numberOfLines={1}>
              {doc.owner?.name || 'Unknown'}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.metaText, { color: colors.textLight }]}>{wordCount} words</Text>
            <Text style={[styles.metaDot, { color: colors.textLight }]}>·</Text>
            <Text style={[styles.metaText, { color: colors.textLight }]}>
              {isTrash && doc.deletedAt
                ? `Deleted ${formatRelativeDate(doc.deletedAt)}`
                : formatRelativeDate(doc.updatedAt)}
            </Text>
          </View>
        </View>

        {isTrash ? (
          <View style={[styles.trashActions, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.restoreBtn, { backgroundColor: colors.primaryLight }]}
              onPress={onRestore}
              activeOpacity={0.8}
            >
              <RotateCcw size={14} color={colors.primary} />
              <Text style={[styles.restoreText, { color: colors.primary }]}>Restore</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteBtn, { backgroundColor: colors.dangerLight }]}
              onPress={onDeletePermanent}
              activeOpacity={0.8}
            >
              <Trash2 size={14} color={colors.danger} />
              <Text style={[styles.deleteText, { color: colors.danger }]}>Delete Forever</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
    ...SHADOWS.sm,
  },
  topBar: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
  },
  sharedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sharedText: {
    fontSize: 11,
    fontWeight: '600',
  },
  menuBtn: {
    padding: 2,
    borderRadius: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  body: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  preview: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  ownerName: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  metaDot: {
    fontSize: 11,
  },
  trashActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  restoreBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  restoreText: {
    fontSize: 13,
    fontWeight: '600',
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
