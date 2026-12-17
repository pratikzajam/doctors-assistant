import { apiClient } from './client';
import { ApiSuccessResponse, AuthResponse, User } from '../types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  specialization?: string;
  licenseNumber?: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponse>>('/auth/login', payload);
    return res.data.data;
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await apiClient.post<ApiSuccessResponse<AuthResponse>>('/auth/register', payload);
    return res.data.data;
  },

  async getMe(): Promise<User> {
    const res = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },

  async updateProfile(payload: {
    fullName?: string;
    specialization?: string | null;
    licenseNumber?: string | null;
  }): Promise<User> {
    const res = await apiClient.patch<ApiSuccessResponse<{ user: User }>>('/auth/me', payload);
    return res.data.data.user;
  },
};
