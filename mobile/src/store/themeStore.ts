import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors } from '../theme/colors';
import { getStoredItem, setStoredItem } from '../utils/storage';

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'nuvora_theme_mode';

interface ThemeState {
  mode: ThemeMode;
  isLoaded: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
  initializeTheme: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',
  isLoaded: false,

  setMode: async (mode) => {
    set({ mode });
    await setStoredItem(THEME_STORAGE_KEY, mode);
  },

  initializeTheme: async () => {
    const saved = await getStoredItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      set({ mode: saved, isLoaded: true });
    } else {
      set({ mode: 'system', isLoaded: true });
    }
  },
}));

export function useTheme(): {
  colors: ThemeColors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
} {
  const systemScheme = useColorScheme();
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const toggleTheme = async () => {
    await setMode(isDark ? 'light' : 'dark');
  };

  return { colors, isDark, mode, setMode, toggleTheme };
}
