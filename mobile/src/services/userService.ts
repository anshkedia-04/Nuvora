import { api } from './api';
import { User } from '../types';

export interface ProfileUpdatePayload {
  name?: string;
  avatar?: string;
  bio?: string;
  jobTitle?: string;
  company?: string;
  location?: string;
}

export const userService = {
  async searchByEmail(query: string): Promise<User[]> {
    const res = await api.get<{ success: true; data: { users: User[] } }>('/users/search', {
      params: { email: query },
    });
    return res.data.data.users;
  },

  async updateProfile(payload: ProfileUpdatePayload): Promise<User> {
    const res = await api.patch<{ success: true; data: { user: User } }>('/users/me', payload);
    return res.data.data.user;
  },
};
