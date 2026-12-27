import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../store/themeStore';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

const SIZES = {
  sm: { img: 28, text: 16, radius: 7 },
  md: { img: 36, text: 20, radius: 9 },
  lg: { img: 52, text: 28, radius: 13 },
};

export function Logo({ size = 'md', showText = true }: LogoProps) {
  const { colors } = useTheme();
  const dim = SIZES[size];
  return (
    <View style={styles.row}>
      <Image
        source={require('../../../assets/nuvora-logo.jpg')}
        style={{ width: dim.img, height: dim.img, borderRadius: dim.radius }}
        resizeMode="cover"
      />
      {showText ? (
        <Text style={[styles.text, { fontSize: dim.text, color: colors.text }]}>Nuvora</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    fontWeight: '700',
    letterSpacing: -0.4,
  },
});
