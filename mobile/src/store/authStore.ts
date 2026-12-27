import { create } from 'zustand';
import { setApiToken, setOnUnauthorized, TOKEN_STORAGE_KEY } from '../services/api';
import { authService } from '../services/authService';
import { mobileNotificationService } from '../services/notificationService';
import { ProfileUpdatePayload, userService } from '../services/userService';
import { getStoredItem, removeStoredItem, setStoredItem } from '../utils/storage';
import { User } from '../types';

function getProfileCacheKey(userId: string): string {
  return `nuvora_profile_extra_${userId}`;
}

async function mergeCachedProfile(user: User): Promise<User> {
  try {
    const raw = await getStoredItem(getProfileCacheKey(user._id));
    if (!raw) return user;
    const cached = JSON.parse(raw) as Partial<User>;
    return {
      ...user,
      name: cached.name || user.name,
      avatar: cached.avatar !== undefined ? cached.avatar : user.avatar,
      bio: cached.bio ?? user.bio ?? '',
      jobTitle: cached.jobTitle ?? user.jobTitle ?? '',
      company: cached.company ?? user.company ?? '',
      location: cached.location ?? user.location ?? '',
    };
  } catch {
    return user;
  }
}

interface AuthState {
  user: User | null;
  token: string | null;
  isInitialized: boolean;
  isLoading: boolean;
  setAuth: (token: string, user: User) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<{ syncedToServer: boolean }>;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  setOnUnauthorized(() => {
    set({ token: null, user: null, isInitialized: true });
  });

  return {
    user: null,
    token: null,
    isInitialized: false,
    isLoading: false,

    setAuth: async (token, user) => {
      setApiToken(token);
      await setStoredItem(TOKEN_STORAGE_KEY, token);
      const merged = await mergeCachedProfile(user);
      set({ token, user: merged, isInitialized: true });
    },

    login: async (email, password) => {
      set({ isLoading: true });
      try {
        const { token, user } = await authService.login({ email, password });
        setApiToken(token);
        await setStoredItem(TOKEN_STORAGE_KEY, token);
        const merged = await mergeCachedProfile(user);
        set({ token, user: merged, isLoading: false, isInitialized: true });
      } catch (err) {
        set({ isLoading: false });
        throw err;
      }
    },

    register: async (name, email, password) => {
      set({ isLoading: true });
      try {
        const { token, user } = await authService.register({ name, email, password });
        setApiToken(token);
        await setStoredItem(TOKEN_STORAGE_KEY, token);
        set({ token, user, isLoading: false, isInitialized: true });
      } catch (err) {
        set({ isLoading: false });
        throw err;
      }
    },

    updateProfile: async (payload) => {
      const current = get().user;
      if (!current) {
        throw new Error('Not signed in');
      }

      const optimisticUser: User = {
        ...current,
        name: payload.name !== undefined ? payload.name : current.name,
        avatar: payload.avatar !== undefined ? payload.avatar : current.avatar,
        bio: payload.bio !== undefined ? payload.bio : current.bio,
        jobTitle: payload.jobTitle !== undefined ? payload.jobTitle : current.jobTitle,
        company: payload.company !== undefined ? payload.company : current.company,
        location: payload.location !== undefined ? payload.location : current.location,
      };

      // Cache locally on device so profile works immediately even offline or before backend redeploy
      await setStoredItem(
        getProfileCacheKey(current._id),
        JSON.stringify({
          name: optimisticUser.name,
          avatar: optimisticUser.avatar,
          bio: optimisticUser.bio ?? '',
          jobTitle: optimisticUser.jobTitle ?? '',
          company: optimisticUser.company ?? '',
          location: optimisticUser.location ?? '',
        })
      );

      let syncedToServer = false;
      try {
        const serverUser = await userService.updateProfile(payload);
        const finalUser = { ...optimisticUser, ...serverUser };
        set({ user: finalUser });
        syncedToServer = true;
      } catch {
        set({ user: optimisticUser });
      }

      return { syncedToServer };
    },

    logout: async () => {
      await mobileNotificationService.unregisterPushNotifications();
      setApiToken(null);
      await removeStoredItem(TOKEN_STORAGE_KEY);
      set({ token: null, user: null, isInitialized: true });
    },

    initializeAuth: async () => {
      const token = await getStoredItem(TOKEN_STORAGE_KEY);
      if (!token) {
        setApiToken(null);
        set({ user: null, token: null, isInitialized: true });
        return;
      }

      setApiToken(token);
      try {
        const user = await authService.getMe();
        const merged = await mergeCachedProfile(user);
        set({ user: merged, token, isInitialized: true });
      } catch {
        setApiToken(null);
        await removeStoredItem(TOKEN_STORAGE_KEY);
        set({ user: null, token: null, isInitialized: true });
      }
    },
  };
});
