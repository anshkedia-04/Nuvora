import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { AlertCircle, FileUp, Upload, X } from 'lucide-react-native';
import { COLORS, SHADOWS } from '../../theme/colors';
import { useTheme } from '../../store/themeStore';
import { PickedUploadFile } from '../../services/documentService';

const ALLOWED_EXTENSIONS = ['.txt', '.md', '.markdown', '.html', '.htm', '.docx', '.pdf', '.json', '.csv'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

interface ImportModalProps {
  visible: boolean;
  onClose: () => void;
  onImport: (file: PickedUploadFile) => Promise<void>;
}

export function ImportModal({ visible, onClose, onImport }: ImportModalProps) {
  const { colors } = useTheme();
  const [selectedFile, setSelectedFile] = useState<(PickedUploadFile & { size?: number }) | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const resetAndClose = () => {
    setSelectedFile(null);
    setError(null);
    setIsUploading(false);
    onClose();
  };

  const handlePickFile = async () => {
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      const lowerName = (asset.name || '').toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

      if (!hasValidExt) {
        setSelectedFile(null);
        setError(
          `Unsupported file format. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`
        );
        return;
      }

      if (asset.size && asset.size > MAX_SIZE_BYTES) {
        setSelectedFile(null);
        setError('File exceeds the 5 MB maximum upload size.');
        return;
      }

      setSelectedFile({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType || undefined,
        size: asset.size || undefined,
        file: (asset as unknown as { file?: File }).file,
      });
    } catch {
      setError('Could not open file picker.');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setError(null);
    setIsUploading(true);
    try {
      await onImport(selectedFile);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import document');
      setIsUploading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Import Document</Text>
            <TouchableOpacity onPress={resetAndClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Convert a file into an editable Nuvora document (max 5 MB).
          </Text>

          <View style={styles.chipsRow}>
            {['.docx', '.pdf', '.md', '.html', '.txt', '.json', '.csv'].map((ext) => (
              <View key={ext} style={[styles.chip, { backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.chipText, { color: colors.textSecondary }]}>{ext}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.pickerBox, { borderColor: colors.primaryBorder, backgroundColor: colors.primaryLight }]}
            onPress={handlePickFile}
            disabled={isUploading}
            activeOpacity={0.75}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.surface }]}>
              <FileUp size={24} color={colors.primary} />
            </View>
            {selectedFile ? (
              <View style={styles.pickedWrap}>
                <Text style={[styles.pickedName, { color: colors.primaryDark }]} numberOfLines={1}>
                  {selectedFile.name}
                </Text>
                {selectedFile.size ? (
                  <Text style={[styles.pickedSize, { color: colors.textMuted }]}>
                    {(selectedFile.size / 1024).toFixed(1)} KB · Tap to change
                  </Text>
                ) : (
                  <Text style={[styles.pickedSize, { color: colors.textMuted }]}>Tap to choose another file</Text>
                )}
              </View>
            ) : (
              <View style={styles.pickedWrap}>
                <Text style={[styles.pickerTitle, { color: colors.text }]}>Tap to choose a file</Text>
                <Text style={[styles.pickerHint, { color: colors.textMuted }]}>From Files, iCloud, or Google Drive</Text>
              </View>
            )}
          </TouchableOpacity>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.dangerLight }]}>
              <AlertCircle size={16} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.cancelBtn, { backgroundColor: colors.surfaceAlt }]}
              onPress={resetAndClose}
              disabled={isUploading}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.uploadBtn,
                { backgroundColor: colors.primary },
                (!selectedFile || isUploading) && styles.disabled,
              ]}
              onPress={handleUpload}
              disabled={!selectedFile || isUploading}
            >
              {isUploading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Upload size={16} color={COLORS.white} />
                  <Text style={styles.uploadText}>Import</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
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
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  chip: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  pickerBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 14,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  pickedWrap: {
    alignItems: 'center',
    gap: 2,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  pickerHint: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  pickedName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
    maxWidth: 280,
  },
  pickedSize: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: 10,
    marginTop: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  uploadBtn: {
    flex: 1.4,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  disabled: {
    opacity: 0.55,
  },
});
