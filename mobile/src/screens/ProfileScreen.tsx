import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Camera,
  Check,
  FileText,
  Image as ImageIcon,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Smartphone,
  Sun,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { useDocumentStore } from '../store/documentStore';
import { ThemeMode, useTheme } from '../store/themeStore';
import { RootStackParamList } from '../types';
import { COLORS, SHADOWS } from '../theme/colors';
import { UserAvatar } from '../components/common/UserAvatar';
import { useToast } from '../components/common/ToastProvider';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

export function ProfileScreen({ navigation }: Props) {
  const toast = useToast();
  const { colors, mode, setMode } = useTheme();
  const { user, updateProfile, logout } = useAuthStore();
  const { documents, reset } = useDocumentStore();

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [company, setCompany] = useState(user?.company || '');
  const [location, setLocation] = useState(user?.location || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [isSaving, setIsSaving] = useState(false);

  const stats = useMemo(() => {
    const activeDocs = documents.filter((d) => !d.isDeleted);
    const owned = activeDocs.filter((d) => d.role === 'owner').length;
    const shared = activeDocs.filter((d) => d.role !== 'owner').length;
    return { total: activeDocs.length, owned, shared };
  }, [documents]);

  const hasChanges =
    name.trim() !== (user?.name || '') ||
    avatar !== (user?.avatar || '') ||
    jobTitle.trim() !== (user?.jobTitle || '') ||
    company.trim() !== (user?.company || '') ||
    location.trim() !== (user?.location || '') ||
    bio.trim() !== (user?.bio || '');

  const pickFromLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      toast.error('Please allow photo library access to upload a profile photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        setAvatar(`data:${mime};base64,${asset.base64}`);
      } else if (asset.uri) {
        setAvatar(asset.uri);
      }
      toast.success('Photo selected — tap Save Changes to keep it');
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      toast.error('Please allow camera access to take a profile photo.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const asset = result.assets[0];
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        setAvatar(`data:${mime};base64,${asset.base64}`);
      } else if (asset.uri) {
        setAvatar(asset.uri);
      }
      toast.success('Photo captured — tap Save Changes to keep it');
    }
  };

  const handlePhotoOptions = () => {
    if (Platform.OS === 'web') {
      void pickFromLibrary();
      return;
    }

    Alert.alert('Profile Photo', 'Choose a photo source', [
      { text: 'Photo Library', onPress: () => void pickFromLibrary() },
      { text: 'Take Photo', onPress: () => void takePhoto() },
      ...(avatar
        ? [{ text: 'Remove Photo', style: 'destructive' as const, onPress: () => setAvatar('') }]
        : []),
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleSave = async () => {
    if (!name.trim() || name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const { syncedToServer } = await updateProfile({
        name: name.trim(),
        avatar,
        bio: bio.trim(),
        jobTitle: jobTitle.trim(),
        company: company.trim(),
        location: location.trim(),
      });
      toast.success(
        syncedToServer ? 'Profile saved to your account' : 'Profile saved on this device'
      );
    } catch {
      toast.error('Could not save profile changes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out of Nuvora?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          reset();
          await logout();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <ArrowLeft size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>My Profile</Text>
        <TouchableOpacity
          style={[
            styles.saveHeaderBtn,
            { backgroundColor: colors.primary },
            (!hasChanges || isSaving) && styles.saveHeaderBtnDisabled,
          ]}
          onPress={() => void handleSave()}
          disabled={!hasChanges || isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Check size={14} color={COLORS.white} />
              <Text style={styles.saveHeaderText}>Save</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero Avatar Card */}
          <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={styles.avatarWrap}
              onPress={handlePhotoOptions}
              activeOpacity={0.85}
            >
              <UserAvatar name={name || user?.name} avatar={avatar} size={96} />
              <View style={[styles.cameraBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
                <Camera size={16} color={COLORS.white} />
              </View>
            </TouchableOpacity>

            <Text style={[styles.heroName, { color: colors.text }]}>{name || user?.name}</Text>
            <Text style={[styles.heroEmail, { color: colors.textMuted }]}>{user?.email}</Text>
            {(jobTitle || company) ? (
              <Text style={[styles.heroRole, { color: colors.primaryDark }]}>
                {[jobTitle, company].filter(Boolean).join(' · ')}
              </Text>
            ) : null}

            <View style={styles.photoActions}>
              <TouchableOpacity
                style={[styles.photoBtn, { backgroundColor: colors.primaryLight, borderColor: colors.primaryBorder }]}
                onPress={() => void pickFromLibrary()}
                activeOpacity={0.8}
              >
                <ImageIcon size={15} color={colors.primaryDark} />
                <Text style={[styles.photoBtnText, { color: colors.primaryDark }]}>Upload Photo</Text>
              </TouchableOpacity>
              {Platform.OS !== 'web' ? (
                <TouchableOpacity
                  style={[styles.photoBtn, { backgroundColor: colors.primaryLight, borderColor: colors.primaryBorder }]}
                  onPress={() => void takePhoto()}
                  activeOpacity={0.8}
                >
                  <Camera size={15} color={colors.primaryDark} />
                  <Text style={[styles.photoBtnText, { color: colors.primaryDark }]}>Camera</Text>
                </TouchableOpacity>
              ) : null}
              {avatar ? (
                <TouchableOpacity
                  style={[styles.removePhotoBtn, { backgroundColor: colors.dangerLight }]}
                  onPress={() => setAvatar('')}
                  activeOpacity={0.8}
                >
                  <Trash2 size={15} color={colors.danger} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Appearance Card */}
          <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
            <View style={[styles.themeTrack, { backgroundColor: colors.surfaceAlt }]}>
              {(
                [
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                  { id: 'system', label: 'System', Icon: Smartphone },
                ] as Array<{ id: ThemeMode; label: string; Icon: React.ComponentType<{ size?: number; color?: string }> }>
              ).map((opt) => {
                const active = mode === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.themeOption,
                      active && { backgroundColor: colors.surface, ...SHADOWS.sm },
                    ]}
                    onPress={() => void setMode(opt.id)}
                    activeOpacity={0.8}
                  >
                    <opt.Icon size={15} color={active ? colors.primary : colors.textMuted} />
                    <Text
                      style={[
                        styles.themeOptionText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <FileText size={18} color={colors.primary} />
              <Text style={[styles.statNum, { color: colors.text }]}>{stats.total}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Total Docs</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <UserIcon size={18} color={colors.success} />
              <Text style={[styles.statNum, { color: colors.text }]}>{stats.owned}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Owned</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Users size={18} color="#A78BFA" />
              <Text style={[styles.statNum, { color: colors.text }]}>{stats.shared}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Shared</Text>
            </View>
          </View>

          {/* Personal Details Form */}
          <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Personal Details</Text>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <UserIcon size={14} color={colors.textMuted} />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Full Name</Text>
              </View>
              <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                value={name}
                onChangeText={setName}
                placeholder="Your full name"
                placeholderTextColor={colors.textLight}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Mail size={14} color={colors.textMuted} />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Email Address</Text>
              </View>
              <View style={[styles.readOnlyInput, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
                <Text style={[styles.readOnlyText, { color: colors.textMuted }]}>{user?.email}</Text>
              </View>
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Briefcase size={14} color={colors.textMuted} />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Job Title / Role</Text>
              </View>
              <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                value={jobTitle}
                onChangeText={setJobTitle}
                placeholder="e.g., Product Manager, Writer, Developer"
                placeholderTextColor={colors.textLight}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Building2 size={14} color={colors.textMuted} />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Organization / Company</Text>
              </View>
              <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                value={company}
                onChangeText={setCompany}
                placeholder="e.g., Nuvora Labs"
                placeholderTextColor={colors.textLight}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <MapPin size={14} color={colors.textMuted} />
                <Text style={[styles.label, { color: colors.textSecondary }]}>Location</Text>
              </View>
              <TextInput
                style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                value={location}
                onChangeText={setLocation}
                placeholder="e.g., Mumbai, India"
                placeholderTextColor={colors.textLight}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>About Me / Bio</Text>
              <TextInput
                style={[styles.textarea, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                value={bio}
                onChangeText={setBio}
                placeholder="Write a short note about yourself, what you work on, or your writing style..."
                placeholderTextColor={colors.textLight}
                multiline
                maxLength={400}
              />
              <Text style={[styles.charCount, { color: colors.textLight }]}>{bio.length}/400</Text>
            </View>

            <TouchableOpacity
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary },
                (!hasChanges || isSaving) && styles.saveBtnDisabled,
              ]}
              onPress={() => void handleSave()}
              disabled={!hasChanges || isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Account Actions */}
          <TouchableOpacity
            style={[styles.logoutCard, { backgroundColor: colors.surface, borderColor: colors.dangerLight }]}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <LogOut size={18} color={colors.danger} />
            <Text style={[styles.logoutText, { color: colors.danger }]}>Sign out of Nuvora</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceAlt,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  saveHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 70,
    justifyContent: 'center',
  },
  saveHeaderBtnDisabled: {
    opacity: 0.4,
  },
  saveHeaderText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 12,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: COLORS.white,
  },
  heroName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  heroEmail: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  heroRole: {
    fontSize: 13,
    color: COLORS.primaryDark,
    fontWeight: '600',
    marginTop: 4,
  },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  removePhotoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.dangerLight,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  statNum: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
    ...SHADOWS.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  themeTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  themeOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  field: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
  },
  readOnlyInput: {
    height: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceAlt,
  },
  readOnlyText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  textarea: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
    backgroundColor: COLORS.background,
    textAlignVertical: 'top',
  },
  charCount: {
    fontSize: 11,
    color: COLORS.textLight,
    textAlign: 'right',
  },
  saveBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.dangerLight,
    borderRadius: 16,
    paddingVertical: 15,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.danger,
  },
});
