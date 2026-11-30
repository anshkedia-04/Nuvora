import { api } from './api';
import { User } from '../types';

export const userService = {
  async searchByEmail(query: string): Promise<User[]> {
    const res = await api.get<{ success: true; data: { users: User[] } }>('/users/search', {
      params: { email: query },
    });
    return res.data.data.users;
  },
};
