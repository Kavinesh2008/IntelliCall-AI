import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, Customer, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoBranchId, demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const customerService = {
  async list(params?: Record<string, unknown>): Promise<{ customers: Customer[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.customers.filter(
        (c) =>
          (!q ||
            c.name.toLowerCase().includes(q) ||
            c.primaryPhone.includes(q) ||
            (c.company || '').toLowerCase().includes(q)) &&
          (!params?.status || c.status === params.status)
      );
      return { customers: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ customers: Customer[] }>>('/customers', { params });
    return {
      customers: data.data.customers,
      meta: data.meta || makeMeta(data.data.customers.length),
    };
  },

  async create(payload: Record<string, unknown>) {
    if (isMockDataMode()) {
      const created: Customer = {
        _id: `cust_${Date.now()}`,
        customerCode: `CUS-${Math.floor(1000 + Math.random() * 8999)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        name: String(payload.name),
        primaryPhone: String(payload.primaryPhone),
        email: payload.email ? String(payload.email) : null,
        company: payload.company ? String(payload.company) : null,
        location: payload.location ? String(payload.location) : null,
        source: String(payload.source || 'MANUAL'),
        customerType: String(payload.customerType || 'INDIVIDUAL'),
        status: 'ACTIVE',
        tags: Array.isArray(payload.tags) ? (payload.tags as string[]) : [],
        notes: [],
        timeline: [{ type: 'CREATED', summary: 'Customer created', createdAt: new Date().toISOString() }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mockState.customers.unshift(created);
      return { customer: created, duplicateWarning: null };
    }
    const { data } = await apiClient.post<ApiEnvelope<{ customer: Customer; duplicateWarning?: unknown }>>(
      '/customers',
      payload
    );
    return data.data;
  },

  async update(customerId: string, payload: Record<string, unknown>): Promise<Customer> {
    if (isMockDataMode()) {
      const idx = mockState.customers.findIndex((c) => c._id === customerId);
      if (idx >= 0) mockState.customers[idx] = { ...mockState.customers[idx], ...payload };
      return mockState.customers[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ customer: Customer }>>(`/customers/${customerId}`, payload);
    return data.data.customer;
  },

  async addNote(customerId: string, content: string): Promise<Customer> {
    if (isMockDataMode()) {
      const c = mockState.customers.find((x) => x._id === customerId) || mockState.customers[0];
      c.notes = [...(c.notes || []), { content, createdAt: new Date().toISOString() }];
      return c;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ customer: Customer }>>(`/customers/${customerId}/notes`, {
      content,
    });
    return data.data.customer;
  },

  async getHistory(customerId: string) {
    if (isMockDataMode()) {
      const customer = mockState.customers.find((c) => c._id === customerId) || mockState.customers[0];
      return {
        customer,
        leads: mockState.leads.filter((l) => (typeof l.customerId === 'string' ? l.customerId : l.customerId._id) === customer._id),
        calls: mockState.calls.filter((c) => (typeof c.customerId === 'string' ? c.customerId : c.customerId?._id) === customer._id),
        followUps: mockState.followUps.filter((f) => (typeof f.customerId === 'string' ? f.customerId : f.customerId?._id) === customer._id),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ customer: Customer; leads: unknown[]; calls: unknown[]; followUps: unknown[] }>>(
      `/customers/${customerId}/history`
    );
    return data.data;
  },

  async listDuplicates(params?: Record<string, unknown>) {
    if (isMockDataMode()) {
      return { customers: [], meta: makeMeta(0) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ customers: Customer[] }>>('/customers/duplicates', { params });
    return { customers: data.data.customers, meta: data.meta || makeMeta(data.data.customers.length) };
  },

  async reviewDuplicate(customerId: string, payload: { duplicateReviewStatus: 'CONFIRMED_UNIQUE' | 'CONFIRMED_DUPLICATE'; note?: string }) {
    if (isMockDataMode()) {
      return { _id: customerId, ...payload };
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ customer: Customer }>>(
      `/customers/${customerId}/duplicate-review`,
      payload
    );
    return data.data.customer;
  },

  async importCsv(file: File, branchId?: string) {
    if (isMockDataMode()) {
      return { importedCount: 3, flaggedDuplicatesCount: 0, errorsCount: 0 };
    }
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/customers/import', formData, {
      params: branchId ? { branchId } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  },

  async exportCsv(params?: Record<string, unknown>): Promise<string> {
    if (isMockDataMode()) {
      return 'Customer Code,Name,Primary Phone,Status\nCUS-DEMO01,Arjun Malhotra,+919845011223,CONTACTED\n';
    }
    const { data } = await apiClient.get<string>('/customers/export', {
      params,
      responseType: 'text',
    });
    return data;
  },
};
