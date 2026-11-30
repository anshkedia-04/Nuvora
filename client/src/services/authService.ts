import { api } from './api';
import { User } from '../types';

export interface AuthResponse {
  token: string;
  user: User;
}

export const authService = {
  async register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    const res = await api.post<{ success: true; data: AuthResponse }>('/auth/register', payload);
    return res.data.data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const res = await api.post<{ success: true; data: AuthResponse }>('/auth/login', payload);
    return res.data.data;
  },

  async getMe(): Promise<User> {
    const res = await api.get<{ success: true; data: { user: User } }>('/auth/me');
    return res.data.data.user;
  },
};
