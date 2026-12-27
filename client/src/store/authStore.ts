import { create } from 'zustand';
import { TOKEN_STORAGE_KEY } from '../services/api';
import { authService } from '../services/authService';
import { notificationService } from '../services/notificationService';
import { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isInitialized: boolean;
  isLoading: boolean;
  setAuth: (token: string, user: User) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem(TOKEN_STORAGE_KEY),
  isInitialized: false,
  isLoading: false,

  setAuth: (token, user) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    set({ token, user, isInitialized: true });
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const { token, user } = await authService.login({ email, password });
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      set({ token, user, isLoading: false, isInitialized: true });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ isLoading: true });
    try {
      const { token, user } = await authService.register({ name, email, password });
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      set({ token, user, isLoading: false, isInitialized: true });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: () => {
    void notificationService.disableWebPush();
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    set({ token: null, user: null, isInitialized: true });
  },

  initializeAuth: async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      set({ user: null, token: null, isInitialized: true });
      return;
    }

    try {
      const user = await authService.getMe();
      set({ user, token, isInitialized: true });
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      set({ user: null, token: null, isInitialized: true });
    }
  },
}));
