import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, Branch, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const branchService = {
  async list(params?: Record<string, unknown>): Promise<{ branches: Branch[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.branches.filter(
        (b) => !q || b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
      );
      return { branches: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ branches: Branch[] }>>('/branches', { params });
    return {
      branches: data.data.branches,
      meta: data.meta || makeMeta(data.data.branches.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<Branch> {
    if (isMockDataMode()) {
      const created: Branch = {
        _id: `br_${Date.now()}`,
        organizationId: demoOrgId,
        name: String(payload.name),
        code: String(payload.code).toUpperCase(),
        phone: String(payload.phone),
        email: payload.email ? String(payload.email) : null,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
      mockState.branches.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ branch: Branch }>>('/branches', payload);
    return data.data.branch;
  },

  async update(branchId: string, payload: Record<string, unknown>): Promise<Branch> {
    if (isMockDataMode()) {
      const idx = mockState.branches.findIndex((b) => b._id === branchId);
      if (idx >= 0) mockState.branches[idx] = { ...mockState.branches[idx], ...payload };
      return mockState.branches[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ branch: Branch }>>(`/branches/${branchId}`, payload);
    return data.data.branch;
  },

  async updateStatus(branchId: string, status: string): Promise<Branch> {
    if (isMockDataMode()) return this.update(branchId, { status });
    const { data } = await apiClient.patch<ApiEnvelope<{ branch: Branch }>>(`/branches/${branchId}/status`, { status });
    return data.data.branch;
  },

  async assignManager(branchId: string, managerId: string | null): Promise<Branch> {
    if (isMockDataMode()) return this.update(branchId, { managerId });
    const { data } = await apiClient.patch<ApiEnvelope<{ branch: Branch }>>(`/branches/${branchId}/manager`, { managerId });
    return data.data.branch;
  },

  async assignAdmin(branchId: string, adminId: string | null): Promise<Branch> {
    if (isMockDataMode()) return this.update(branchId, { adminId });
    const { data } = await apiClient.patch<ApiEnvelope<{ branch: Branch }>>(`/branches/${branchId}/admin`, { adminId });
    return data.data.branch;
  },

  async getOverview(branchId: string) {
    if (isMockDataMode()) {
      return {
        employeesCount: mockState.users.filter((u) => u.branchId === branchId).length,
        teamsCount: mockState.teams.length,
        customersCount: mockState.customers.filter((c) => c.branchId === branchId).length,
        leadsCount: mockState.leads.filter((l) => l.branchId === branchId).length,
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(`/branches/${branchId}/overview`);
    return data.data;
  },
};
