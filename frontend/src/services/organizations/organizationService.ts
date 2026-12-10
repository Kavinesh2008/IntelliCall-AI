import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, Organization, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { makeMeta, mockState } from '../mock/mockDataStore';

export const organizationService = {
  async list(params?: Record<string, unknown>): Promise<{ organizations: Organization[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.organizations.filter(
        (o) => !q || o.name.toLowerCase().includes(q) || o.code.toLowerCase().includes(q)
      );
      return { organizations: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ organizations: Organization[] }>>('/organizations', { params });
    return {
      organizations: data.data.organizations,
      meta: data.meta || makeMeta(data.data.organizations.length),
    };
  },

  async getCurrent(): Promise<Organization> {
    if (isMockDataMode()) return mockState.organizations[0];
    const { data } = await apiClient.get<ApiEnvelope<{ organization: Organization }>>('/organizations/current');
    return data.data.organization;
  },

  async getById(organizationId: string): Promise<Organization> {
    if (isMockDataMode()) {
      return mockState.organizations.find((o) => o._id === organizationId) || mockState.organizations[0];
    }
    const { data } = await apiClient.get<ApiEnvelope<{ organization: Organization }>>(
      `/organizations/${organizationId}`
    );
    return data.data.organization;
  },

  async create(payload: Record<string, unknown>): Promise<Organization> {
    if (isMockDataMode()) {
      const created: Organization = {
        _id: `org_${Date.now()}`,
        name: String(payload.name),
        code: String(payload.code).toUpperCase(),
        contactEmail: String(payload.contactEmail),
        contactPhone: String(payload.contactPhone),
        industry: payload.industry ? String(payload.industry) : undefined,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
      mockState.organizations.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ organization: Organization }>>('/organizations', payload);
    return data.data.organization;
  },

  async update(organizationId: string, payload: Record<string, unknown>): Promise<Organization> {
    if (isMockDataMode()) {
      const idx = mockState.organizations.findIndex((o) => o._id === organizationId);
      if (idx >= 0) mockState.organizations[idx] = { ...mockState.organizations[idx], ...payload };
      return mockState.organizations[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ organization: Organization }>>(
      `/organizations/${organizationId}`,
      payload
    );
    return data.data.organization;
  },

  async updateStatus(organizationId: string, status: string): Promise<Organization> {
    if (isMockDataMode()) {
      return this.update(organizationId, { status });
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ organization: Organization }>>(
      `/organizations/${organizationId}/status`,
      { status }
    );
    return data.data.organization;
  },

  async getAnalytics(organizationId: string) {
    if (isMockDataMode()) {
      return {
        counts: {
          branches: mockState.branches.length,
          employees: mockState.users.length,
          teams: mockState.teams.length,
          customers: mockState.customers.length,
          leads: mockState.leads.length,
        },
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      `/organizations/${organizationId}/analytics`
    );
    return data.data;
  },
};
