import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, Lead, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoBranchId, demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const leadService = {
  async list(params?: Record<string, unknown>): Promise<{ leads: Lead[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.leads.filter(
        (l) =>
          (!q || l.title.toLowerCase().includes(q) || l.leadCode.toLowerCase().includes(q)) &&
          (!params?.status || l.status === params.status) &&
          (!params?.priority || l.priority === params.priority)
      );
      return { leads: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ leads: Lead[] }>>('/leads', { params });
    return {
      leads: data.data.leads,
      meta: data.meta || makeMeta(data.data.leads.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<Lead> {
    if (isMockDataMode()) {
      const cust = mockState.customers.find((c) => c._id === payload.customerId) || mockState.customers[0];
      const created: Lead = {
        _id: `ld_${Date.now()}`,
        leadCode: `LD-${Math.floor(1000 + Math.random() * 8999)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        customerId: { _id: cust._id, customerCode: cust.customerCode, name: cust.name, primaryPhone: cust.primaryPhone },
        title: String(payload.title),
        source: String(payload.source || 'MANUAL'),
        priority: String(payload.priority || 'MEDIUM'),
        status: payload.assignedTo ? 'ASSIGNED' : 'NEW',
        expectedValue: payload.expectedValue ? Number(payload.expectedValue) : 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mockState.leads.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ lead: Lead }>>('/leads', payload);
    return data.data.lead;
  },

  async update(leadId: string, payload: Record<string, unknown>): Promise<Lead> {
    if (isMockDataMode()) {
      const idx = mockState.leads.findIndex((l) => l._id === leadId);
      if (idx >= 0) mockState.leads[idx] = { ...mockState.leads[idx], ...payload };
      return mockState.leads[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ lead: Lead }>>(`/leads/${leadId}`, payload);
    return data.data.lead;
  },

  async changeStatus(leadId: string, payload: { status: string; reason?: string; nextFollowUpAt?: string | null }): Promise<Lead> {
    if (isMockDataMode()) {
      return this.update(leadId, { status: payload.status });
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ lead: Lead }>>(`/leads/${leadId}/status`, payload);
    return data.data.lead;
  },

  async addNote(leadId: string, content: string): Promise<Lead> {
    if (isMockDataMode()) {
      return mockState.leads.find((l) => l._id === leadId) || mockState.leads[0];
    }
    const { data } = await apiClient.post<ApiEnvelope<{ lead: Lead }>>(`/leads/${leadId}/notes`, { content });
    return data.data.lead;
  },

  async getTimeline(leadId: string) {
    if (isMockDataMode()) {
      const lead = mockState.leads.find((l) => l._id === leadId) || mockState.leads[0];
      return { lead, notes: [], statusHistory: [], assignmentHistory: [], timeline: [] };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(`/leads/${leadId}/timeline`);
    return data.data;
  },

  async previewImport(file: File) {
    if (isMockDataMode()) {
      return {
        totalRows: 2,
        validRowsCount: 2,
        invalidRowsCount: 0,
        preview: [
          { rowNumber: 2, title: 'Sample Enterprise Lead', customerName: 'Demo Contact', phone: '+919876543210', priority: 'HIGH', valid: true, issues: [] },
        ],
      };
    }
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/leads/import/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },

  async importCsv(file: File, branchId?: string) {
    if (isMockDataMode()) {
      return { importedCount: 2, createdCustomersCount: 2, linkedCustomersCount: 0, failedCount: 0, errors: [] };
    }
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/leads/import', formData, {
      params: branchId ? { branchId } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },

  async archive(leadId: string) {
    if (isMockDataMode()) return { _id: leadId };
    const { data } = await apiClient.delete<ApiEnvelope<{ lead: Lead }>>(`/leads/${leadId}`);
    return data.data.lead;
  },

  async bulkAssign(payload: { leadIds: string[]; assignedTo: string; reason?: string }) {
    if (isMockDataMode()) {
      return { assignedCount: payload.leadIds.length, failedCount: 0 };
    }
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/lead-assignments/bulk', payload);
    return data.data;
  },

  async autoAssign(payload: { leadId: string; strategy?: string; teamId?: string; reason?: string }) {
    if (isMockDataMode()) {
      const target = mockState.users.find((u) => u.role === 'TELECALLER') || mockState.users[0];
      return {
        lead: await this.update(payload.leadId, { assignedTo: { _id: target.id, fullName: target.fullName, email: target.email }, status: 'ASSIGNED' }),
        explanation: { strategy: payload.strategy || 'LEAST_ACTIVE', reason: 'Demo lowest active lead count' },
      };
    }
    const { data } = await apiClient.post<ApiEnvelope<{ lead: Lead; explanation?: unknown }>>(
      '/lead-assignments/auto',
      payload
    );
    return data.data;
  },

  async manualAssign(payload: { leadId: string; assignedTo: string; reason?: string }) {
    if (isMockDataMode()) {
      const target = mockState.users.find((u) => u.id === payload.assignedTo || u._id === payload.assignedTo);
      return {
        lead: await this.update(payload.leadId, {
          assignedTo: target ? { _id: target.id, fullName: target.fullName, email: target.email } : null,
          status: 'ASSIGNED',
        }),
      };
    }
    const { data } = await apiClient.post<ApiEnvelope<{ lead: Lead }>>('/lead-assignments/manual', payload);
    return data.data;
  },

  async rebalance(payload: { branchId?: string; strategy?: string; limit?: number }) {
    if (isMockDataMode()) {
      return { assignedCount: 2, skippedCount: 0 };
    }
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/lead-assignments/rebalance', payload);
    return data.data;
  },

  async previewEligibility(params?: Record<string, unknown>) {
    if (isMockDataMode()) {
      return {
        candidates: mockState.users
          .filter((u) => u.role === 'TELECALLER' || u.role === 'TEAM_LEADER')
          .map((u) => ({ employeeId: u.id, fullName: u.fullName, activeLeadCount: u.activeLeadCount || 0, maxLeadCapacity: u.maxLeadCapacity || 50 })),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>('/lead-assignments/eligibility', { params });
    return data.data;
  },
};
