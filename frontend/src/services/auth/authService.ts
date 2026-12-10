import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, AuthUser } from '../../types/api';
import { apiClient, tokenStorage } from '../api/client';
import { mockState } from '../mock/mockDataStore';

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  role?: 'EMPLOYEE' | 'TELECALLER';
}

export const authService = {
  async login({ email, password, rememberMe = true }: LoginPayload) {
    if (isMockDataMode()) {
      const found =
        mockState.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ||
        mockState.users[0];
      const token = `demo_jwt_${found.role}`;
      tokenStorage.set(token, rememberMe);
      return { user: found, accessToken: token };
    }

    const { data } = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/login',
      { email, password }
    );
    tokenStorage.set(data.data.accessToken, rememberMe);
    return data.data;
  },

  async register(payload: RegisterPayload) {
    if (isMockDataMode()) {
      const created: AuthUser = {
        id: `demo_${Date.now()}`,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone || null,
        role: payload.role || 'EMPLOYEE',
        organizationId: mockState.organizations[0]._id,
        branchId: mockState.branches[0]._id,
        status: 'ACTIVE',
      };
      mockState.users.push(created);
      const token = `demo_jwt_${created.role}`;
      tokenStorage.set(token, true);
      return { user: created, accessToken: token };
    }

    const { data } = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/register',
      payload
    );
    tokenStorage.set(data.data.accessToken, true);
    return data.data;
  },

  async getCurrentUser(): Promise<AuthUser> {
    if (isMockDataMode()) {
      const token = tokenStorage.get() || '';
      const roleMatch = token.replace('demo_jwt_', '');
      return mockState.users.find((u) => u.role === roleMatch) || mockState.users[0];
    }

    const { data } = await apiClient.get<ApiEnvelope<{ user: AuthUser }>>('/auth/me');
    return data.data.user;
  },

  async logout(): Promise<void> {
    try {
      if (!isMockDataMode() && tokenStorage.get()) {
        await apiClient.post('/auth/logout');
      }
    } finally {
      tokenStorage.clear();
    }
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }) {
    if (isMockDataMode()) {
      return { message: 'Demo mode: password change simulated' };
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/change-password',
      payload
    );
    if (data.data?.accessToken) {
      tokenStorage.set(data.data.accessToken, tokenStorage.isRemembered());
    }
    return data;
  },

  async forgotPassword(email: string) {
    if (isMockDataMode()) {
      return {
        message:
          'Demo mode: email delivery is not configured in development. Contact your administrator for reset support.',
      };
    }
    const { data } = await apiClient.post<ApiEnvelope<unknown>>('/auth/forgot-password', {
      email,
    });
    return data;
  },

  async resetPassword(payload: { token: string; newPassword: string }) {
    if (isMockDataMode()) {
      return { message: 'Demo mode: password reset simulated.' };
    }
    const { data } = await apiClient.post<ApiEnvelope<unknown>>('/auth/reset-password', payload);
    return data;
  },
};
