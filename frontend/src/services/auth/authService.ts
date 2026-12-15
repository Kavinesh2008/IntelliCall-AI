import { appEnv, isMockDataMode } from '../../config/env';
import type { ApiEnvelope, AuthUser } from '../../types/api';
import { apiClient, tokenStorage } from '../api/client';
import { mockState } from '../mock/mockDataStore';

export interface LoginPayload {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

export interface BootstrapSuperAdminPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  organizationName?: string;
  organizationCode?: string;
  bootstrapKey: string;
}

export interface SignupSuperAdminPayload {
  organizationName: string;
  organizationCode?: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  acceptTerms: true;
}

export const authService = {
  async getSetupStatus(): Promise<{ superAdminExists: boolean }> {
    if (isMockDataMode()) {
      return { superAdminExists: true };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ superAdminExists: boolean }>>(
      '/auth/setup-status'
    );
    return data.data;
  },

  async signupSuperAdmin(payload: SignupSuperAdminPayload) {
    const { data } = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/signup-super-admin',
      {
        organizationName: payload.organizationName,
        ...(payload.organizationCode ? { organizationCode: payload.organizationCode } : {}),
        fullName: payload.fullName,
        username: payload.username,
        email: payload.email,
        phone: payload.phone,
        password: payload.password,
        acceptTerms: payload.acceptTerms,
      }
    );
    tokenStorage.set(data.data.accessToken, true);
    return data.data;
  },

  async bootstrapSuperAdmin(payload: BootstrapSuperAdminPayload) {
    const { data } = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/bootstrap-super-admin',
      {
        fullName: payload.fullName,
        email: payload.email,
        password: payload.password,
        ...(payload.phone ? { phone: payload.phone } : {}),
        ...(payload.organizationName ? { organizationName: payload.organizationName } : {}),
        ...(payload.organizationCode ? { organizationCode: payload.organizationCode } : {}),
      },
      {
        headers: {
          'x-bootstrap-key': payload.bootstrapKey,
        },
      }
    );
    tokenStorage.set(data.data.accessToken, true);
    return data.data;
  },
  async login({ identifier, password, rememberMe = true }: LoginPayload) {
    if (isMockDataMode()) {
      const normalized = identifier.trim().toLowerCase();
      const found = mockState.users.find(
        (u) =>
          u.email.toLowerCase() === normalized ||
          (u.username && u.username.toLowerCase() === normalized)
      );
      if (!found || (appEnv.demoPassword && password !== appEnv.demoPassword)) {
        throw new Error('Invalid email/username or demo password.');
      }
      const token = `demo_jwt_${found.role}`;
      tokenStorage.set(token, rememberMe);
      return { user: found, accessToken: token };
    }

    const { data } = await apiClient.post<ApiEnvelope<{ user: AuthUser; accessToken: string }>>(
      '/auth/login',
      { identifier, password }
    );
    tokenStorage.set(data.data.accessToken, rememberMe);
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

  async verifyInvitation(token: string): Promise<{ valid: boolean; user: AuthUser }> {
    const { data } = await apiClient.get<ApiEnvelope<{ valid: boolean; user: AuthUser }>>(
      `/auth/invitation/${encodeURIComponent(token)}`
    );
    return data.data;
  },

  async acceptInvitation(payload: { token: string; password: string }) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ user: AuthUser; accessToken: string; refreshToken?: string }>
    >('/auth/accept-invitation', payload);
    tokenStorage.set(data.data.accessToken, true);
    return data.data;
  },
};
