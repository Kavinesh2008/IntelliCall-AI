import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, FollowUpRecord, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoBranchId, demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const followupService = {
  async list(params?: Record<string, unknown>): Promise<{ followUps: FollowUpRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const filtered = mockState.followUps.filter((f) => !params?.status || f.status === params.status);
      return { followUps: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ followUps: FollowUpRecord[] }>>('/follow-ups', { params });
    return {
      followUps: data.data.followUps,
      meta: data.meta || makeMeta(data.data.followUps.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<FollowUpRecord> {
    if (isMockDataMode()) {
      const lead = mockState.leads.find((l) => l._id === payload.leadId) || mockState.leads[0];
      const created: FollowUpRecord = {
        _id: `fu_${Date.now()}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        leadId: { _id: lead._id, leadCode: lead.leadCode, title: lead.title, status: lead.status },
        scheduledAt: String(payload.scheduledAt),
        priority: String(payload.priority || 'MEDIUM'),
        status: 'PENDING',
        notes: payload.notes ? String(payload.notes) : null,
        createdAt: new Date().toISOString(),
      };
      mockState.followUps.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ followUp: FollowUpRecord }>>('/follow-ups', payload);
    return data.data.followUp;
  },

  async complete(followUpId: string, payload: { completionNotes?: string; outcome?: string } = {}): Promise<FollowUpRecord> {
    if (isMockDataMode()) {
      const idx = mockState.followUps.findIndex((f) => f._id === followUpId);
      if (idx >= 0) mockState.followUps[idx] = { ...mockState.followUps[idx], status: 'COMPLETED', completedAt: new Date().toISOString() };
      return mockState.followUps[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ followUp: FollowUpRecord }>>(
      `/follow-ups/${followUpId}/complete`,
      payload
    );
    return data.data.followUp;
  },

  async reschedule(followUpId: string, payload: { scheduledAt: string; notes?: string; priority?: string }): Promise<FollowUpRecord> {
    if (isMockDataMode()) {
      const idx = mockState.followUps.findIndex((f) => f._id === followUpId);
      if (idx >= 0) mockState.followUps[idx] = { ...mockState.followUps[idx], status: 'RESCHEDULED', scheduledAt: payload.scheduledAt };
      return mockState.followUps[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ followUp: FollowUpRecord }>>(
      `/follow-ups/${followUpId}/reschedule`,
      payload
    );
    return data.data.followUp;
  },

  async escalate(followUpId: string, payload: { escalatedTo: string; notes?: string }): Promise<FollowUpRecord> {
    if (isMockDataMode()) {
      return mockState.followUps.find((f) => f._id === followUpId) || mockState.followUps[0];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ followUp: FollowUpRecord }>>(
      `/follow-ups/${followUpId}/escalate`,
      payload
    );
    return data.data.followUp;
  },
};
