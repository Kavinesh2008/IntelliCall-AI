import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, CallRecord, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { demoBranchId, demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const callService = {
  async getProviderStatus() {
    if (isMockDataMode()) {
      return { activeProvider: 'MOCK', isSimulated: true, exotelConfigured: false };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ activeProvider: string; isSimulated: boolean; exotelConfigured?: boolean }>>(
      '/telephony/provider-status'
    );
    return data.data;
  },

  async list(params?: Record<string, unknown>): Promise<{ calls: CallRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const filtered = mockState.calls.filter(
        (c) => (!params?.status || c.status === params.status) && (!params?.outcome || c.outcome === params.outcome)
      );
      return { calls: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ calls: CallRecord[] }>>('/calls', { params });
    return {
      calls: data.data.calls,
      meta: data.meta || makeMeta(data.data.calls.length),
    };
  },

  async initiateCall(payload: {
    leadId: string;
    callerNumber?: string;
    recordingConsent?: boolean;
    enableRecording?: boolean;
    notes?: string;
  }): Promise<CallRecord> {
    if (isMockDataMode()) {
      const lead = mockState.leads.find((l) => l._id === payload.leadId) || mockState.leads[0];
      const cust = typeof lead.customerId === 'string' ? mockState.customers[0] : lead.customerId;
      const created: CallRecord = {
        _id: `call_${Date.now()}`,
        callCode: `CALL-${Math.floor(1000 + Math.random() * 8999)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        leadId: { _id: lead._id, leadCode: lead.leadCode, title: lead.title, status: lead.status },
        customerId: { _id: cust._id, customerCode: cust.customerCode, name: cust.name, primaryPhone: cust.primaryPhone },
        direction: 'OUTBOUND',
        provider: 'MOCK',
        isSimulated: true,
        providerCallSid: `MOCK_SID_${Date.now()}`,
        callerNumber: payload.callerNumber || '+918040001001',
        customerNumber: cust.primaryPhone,
        status: 'INITIATED',
        durationSeconds: 0,
        recordingConsent: Boolean(payload.recordingConsent),
        notes: payload.notes || null,
        startedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      mockState.calls.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ call: CallRecord }>>('/calls', payload);
    return data.data.call;
  },

  async simulateStatus(
    callId: string,
    payload: { status: string; durationSeconds?: number; simulateRecording?: boolean; failureReason?: string }
  ): Promise<CallRecord> {
    if (isMockDataMode()) {
      const idx = mockState.calls.findIndex((c) => c._id === callId);
      if (idx >= 0) {
        mockState.calls[idx] = {
          ...mockState.calls[idx],
          status: payload.status as CallRecord['status'],
          durationSeconds: payload.durationSeconds ?? mockState.calls[idx].durationSeconds,
          recordingStatus: payload.simulateRecording ? 'AVAILABLE' : mockState.calls[idx].recordingStatus,
          endedAt: ['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED'].includes(payload.status)
            ? new Date().toISOString()
            : undefined,
        };
      }
      return mockState.calls[Math.max(0, idx)];
    }
    const { data } = await apiClient.post<ApiEnvelope<{ call: CallRecord }>>(
      `/calls/${callId}/simulate-status`,
      payload
    );
    return data.data.call;
  },

  async submitOutcome(
    callId: string,
    payload: {
      outcome: string;
      notes?: string;
      customerResponseSummary?: string;
      nextFollowUpAt?: string;
      followUpPriority?: string;
      followUpNotes?: string;
    }
  ) {
    if (isMockDataMode()) {
      const idx = mockState.calls.findIndex((c) => c._id === callId);
      if (idx >= 0) {
        mockState.calls[idx] = {
          ...mockState.calls[idx],
          outcome: payload.outcome,
          notes: payload.notes || mockState.calls[idx].notes,
        };
      }
      return { call: mockState.calls[Math.max(0, idx)], followUp: null };
    }
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      `/calls/${callId}/outcome`,
      payload
    );
    return data.data;
  },

  async getRecordingAccess(callId: string) {
    if (isMockDataMode()) {
      return {
        recording: { status: 'AVAILABLE', mimeType: 'audio/mpeg', durationSeconds: 120, isSimulated: true },
        accessToken: 'demo_short_lived_token',
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ recording: Record<string, unknown>; accessToken: string; expiresAt: string }>>(
      `/calls/${callId}/recording`
    );
    return data.data;
  },
};
