import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme/colors';

interface UserAvatarProps {
  name?: string;
  avatar?: string;
  size?: number;
}

const AVATAR_COLORS = [
  '#4F46E5',
  '#7C3AED',
  '#0891B2',
  '#059669',
  '#D97706',
  '#E11D48',
];

function getInitials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getColorForName(name?: string): string {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function UserAvatar({ name, avatar, size = 32 }: UserAvatarProps) {
  const isImageUrl =
    Boolean(avatar) &&
    (avatar!.startsWith('http://') ||
      avatar!.startsWith('https://') ||
      avatar!.startsWith('data:image/') ||
      avatar!.startsWith('file://') ||
      avatar!.startsWith('content://'));

  if (isImageUrl) {
    return (
      <Image
        source={{ uri: avatar }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: getColorForName(name),
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize: Math.max(10, Math.round(size * 0.38)) }]}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: COLORS.white,
    fontWeight: '700',
  },
});
