import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, AuthUser, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const employeeService = {
  async list(params?: Record<string, unknown>): Promise<{ employees: AuthUser[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.users.filter(
        (u) =>
          (!q || u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) &&
          (!params?.role || u.role === params.role) &&
          (!params?.branchId || u.branchId === params.branchId) &&
          (!params?.status || u.status === params.status)
      );
      return { employees: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ employees: AuthUser[] }>>('/employees', { params });
    return {
      employees: data.data.employees,
      meta: data.meta || makeMeta(data.data.employees.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<AuthUser> {
    if (isMockDataMode()) {
      const created: AuthUser = {
        id: `emp_${Date.now()}`,
        _id: `emp_${Date.now()}`,
        employeeId: payload.employeeId ? String(payload.employeeId) : `EMP-${Math.floor(100 + Math.random() * 900)}`,
        fullName: String(payload.fullName),
        email: String(payload.email),
        phone: payload.phone ? String(payload.phone) : null,
        role: payload.role as AuthUser['role'],
        organizationId: demoOrgId,
        branchId: payload.branchId ? String(payload.branchId) : null,
        teamId: payload.teamId ? String(payload.teamId) : null,
        extensionNumber: payload.extensionNumber ? String(payload.extensionNumber) : null,
        designation: payload.designation ? String(payload.designation) : null,
        status: (payload.status as AuthUser['status']) || 'ACTIVE',
        workStatus: 'AVAILABLE',
        activeLeadCount: 0,
        maxLeadCapacity: Number(payload.maxLeadCapacity || 50),
        createdAt: new Date().toISOString(),
      };
      mockState.users.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ employee: AuthUser }>>('/employees', payload);
    return data.data.employee;
  },

  async update(employeeId: string, payload: Record<string, unknown>): Promise<AuthUser> {
    if (isMockDataMode()) {
      const idx = mockState.users.findIndex((u) => u.id === employeeId || u._id === employeeId);
      if (idx >= 0) mockState.users[idx] = { ...mockState.users[idx], ...payload };
      return mockState.users[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(`/employees/${employeeId}`, payload);
    return data.data.employee;
  },

  async changeRole(employeeId: string, role: string): Promise<AuthUser> {
    if (isMockDataMode()) return this.update(employeeId, { role });
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(`/employees/${employeeId}/role`, { role });
    return data.data.employee;
  },

  async updateStatus(employeeId: string, status: string): Promise<AuthUser> {
    if (isMockDataMode()) return this.update(employeeId, { status });
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(`/employees/${employeeId}/status`, { status });
    return data.data.employee;
  },

  async assignBranch(employeeId: string, branchId: string): Promise<AuthUser> {
    if (isMockDataMode()) return this.update(employeeId, { branchId, teamId: null });
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(`/employees/${employeeId}/branch`, { branchId });
    return data.data.employee;
  },

  async assignTeam(employeeId: string, teamId: string | null): Promise<AuthUser> {
    if (isMockDataMode()) return this.update(employeeId, { teamId });
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(`/employees/${employeeId}/team`, { teamId });
    return data.data.employee;
  },

  async updateWorkStatus(employeeId: string, payload: { workStatus?: string; isAvailableForLeads?: boolean }) {
    if (isMockDataMode()) return this.update(employeeId, payload);
    const { data } = await apiClient.patch<ApiEnvelope<{ employee: AuthUser }>>(
      `/employees/${employeeId}/work-status`,
      payload
    );
    return data.data.employee;
  },

  async getStats(employeeId: string) {
    if (isMockDataMode()) {
      return { activeLeadCount: 8, completedCalls: 34, pendingFollowUps: 3 };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(`/employees/${employeeId}/stats`);
    return data.data;
  },

  async resetPassword(employeeId: string, newPassword: string) {
    if (isMockDataMode()) {
      return { ok: true };
    }
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      `/employees/${employeeId}/reset-password`,
      { newPassword }
    );
    return data.data;
  },

  async resendInvitation(
    employeeId: string
  ): Promise<{ user: AuthUser; invitationDelivery?: AuthUser['invitationDelivery'] }> {
    if (isMockDataMode()) {
      return {
        user: mockState.users.find((u) => u.id === employeeId) || mockState.users[0],
        invitationDelivery: { sent: false, provider: 'DISABLED', reason: 'Mock mode' },
      };
    }
    const { data } = await apiClient.post<
      ApiEnvelope<{ user: AuthUser; invitationDelivery?: AuthUser['invitationDelivery'] }>
    >(`/employees/${employeeId}/resend-invitation`);
    return data.data;
  },
};
