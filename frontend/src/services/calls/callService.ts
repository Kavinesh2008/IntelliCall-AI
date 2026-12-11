import { appEnv, isMockDataMode } from '../../config/env';
import type {
  ApiEnvelope,
  CallRecord,
  ExtensionRecord,
  MyExtensionCredentials,
  PaginationMeta,
  TelephonyConfigRecord,
} from '../../types/api';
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

  async getById(callId: string): Promise<CallRecord> {
    if (isMockDataMode()) {
      return mockState.calls.find((c) => c._id === callId) || mockState.calls[0];
    }
    const { data } = await apiClient.get<ApiEnvelope<{ call: CallRecord }>>(`/calls/${callId}`);
    return data.data.call;
  },

  async initiateCall(payload: {
    leadId?: string;
    customerNumber?: string;
    branchId?: string;
    callerNumber?: string;
    recordingConsent?: boolean;
    enableRecording?: boolean;
    notes?: string;
  }): Promise<CallRecord> {
    if (isMockDataMode()) {
      const lead = payload.leadId
        ? mockState.leads.find((l) => l._id === payload.leadId) || mockState.leads[0]
        : null;
      const cust = lead && typeof lead.customerId !== 'string' ? lead.customerId : mockState.customers[0];
      const created: CallRecord = {
        _id: `call_${Date.now()}`,
        callCode: `CALL-${Math.floor(1000 + Math.random() * 8999)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        leadId: lead ? { _id: lead._id, leadCode: lead.leadCode, title: lead.title, status: lead.status } : null,
        customerId: lead ? { _id: cust._id, customerCode: cust.customerCode, name: cust.name, primaryPhone: cust.primaryPhone } : null,
        direction: 'OUTBOUND',
        provider: 'MOCK',
        isSimulated: true,
        providerCallSid: `MOCK_SID_${Date.now()}`,
        callerNumber: payload.callerNumber || '+918040001001',
        customerNumber: payload.customerNumber || cust.primaryPhone,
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

  async hangup(callId: string): Promise<CallRecord> {
    if (isMockDataMode()) {
      return this.simulateStatus(callId, { status: 'COMPLETED', durationSeconds: 10 });
    }
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/hangup`);
    return data.data;
  },

  async toggleHold(callId: string, hold: boolean): Promise<CallRecord> {
    if (isMockDataMode()) {
      return this.simulateStatus(callId, { status: hold ? 'ON_HOLD' : 'CONNECTED' });
    }
    const { data } = await apiClient.post<ApiEnvelope<CallRecord>>(`/calls/${callId}/hold`, {
      hold,
    });
    return data.data;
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
        streamPath: '',
        streamUrl: null as string | null,
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      };
    }
    const { data } = await apiClient.get<
      ApiEnvelope<{
        recording: Record<string, unknown>;
        accessToken: string;
        streamPath?: string;
        expiresAt: string;
      }>
    >(`/calls/${callId}/recording`);
    return {
      ...data.data,
      streamUrl: data.data.streamPath
        ? `${appEnv.apiBaseUrl.replace(/\/api\/v1$/, '')}${data.data.streamPath}`
        : null,
    };
  },

  async initiateInternal(payload: { targetExtension?: string; targetUserId?: string; notes?: string }): Promise<CallRecord> {
    if (isMockDataMode()) {
      const created: CallRecord = {
        _id: `call_int_${Date.now()}`,
        callCode: `CALL-${Math.floor(1000 + Math.random() * 8999)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        direction: 'INTERNAL',
        callCategory: 'INTERNAL_WEBRTC',
        provider: 'MOCK',
        isSimulated: true,
        providerCallSid: `webrtc_demo_${Date.now()}`,
        callerNumber: '1001',
        customerNumber: payload.targetExtension || '1002',
        callerExtension: '1001',
        calleeExtension: payload.targetExtension || '1002',
        status: 'RINGING',
        durationSeconds: 0,
        createdAt: new Date().toISOString(),
      };
      mockState.calls.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ call: CallRecord }>>('/calls/internal', payload);
    return data.data.call;
  },

  async updateInternalStatus(callId: string, payload: { status: string; durationSeconds?: number; failureReason?: string }): Promise<CallRecord> {
    if (isMockDataMode()) {
      return this.simulateStatus(callId, payload);
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ call: CallRecord }>>(
      `/calls/${callId}/internal-status`,
      payload
    );
    return data.data.call;
  },

  async getPublicSummary() {
    if (isMockDataMode()) {
      return {
        activeProvider: 'MOCK',
        connectionStatus: 'NOT_CONFIGURED',
        centralInboundNumber: '+918040009001',
        centralOutboundNumber: '+918040009002',
        webrtcConfigured: false,
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>('/telephony/summary');
    return data.data;
  },

  async getMyExtension(): Promise<MyExtensionCredentials> {
    if (isMockDataMode()) {
      return {
        assigned: true,
        extension: {
          id: 'ext_demo_1001',
          extensionNumber: '1001',
          sipUsername: 'demo_1001',
          sipSecret: 'demo-only-not-live',
          displayName: 'Demo Agent',
          webrtcEnabled: true,
          status: 'ACTIVE',
        },
        webrtc: {
          activeProvider: 'MOCK',
          wssUrl: null,
          sipDomain: null,
          stunServers: ['stun:stun.l.google.com:19302'],
          dtlsSrtpEnabled: true,
          centralOutboundNumber: '+918040009002',
        },
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<MyExtensionCredentials>>('/telephony/my-extension');
    return data.data;
  },

  async listExtensions(params?: Record<string, unknown>): Promise<{ extensions: ExtensionRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      return { extensions: [], meta: makeMeta(0) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ extensions: ExtensionRecord[] }>>('/telephony/extensions', { params });
    return { extensions: data.data.extensions, meta: data.meta || makeMeta(data.data.extensions.length) };
  },

  async assignExtension(payload: { employeeId: string; extensionNumber?: string; webrtcEnabled?: boolean; replaceExisting?: boolean }) {
    const { data } = await apiClient.post<ApiEnvelope<{ extension: ExtensionRecord }>>('/telephony/extensions/assign', payload);
    return data.data.extension;
  },

  async deactivateExtension(extensionId: string, reason?: string) {
    const { data } = await apiClient.patch<ApiEnvelope<{ extension: ExtensionRecord }>>(
      `/telephony/extensions/${extensionId}/deactivate`,
      { reason }
    );
    return data.data.extension;
  },

  async getCentralConfig(): Promise<TelephonyConfigRecord> {
    const { data } = await apiClient.get<ApiEnvelope<{ config: TelephonyConfigRecord }>>('/telephony/config');
    return data.data.config;
  },

  async updateCentralConfig(payload: Record<string, unknown>): Promise<TelephonyConfigRecord> {
    const { data } = await apiClient.put<ApiEnvelope<{ config: TelephonyConfigRecord }>>('/telephony/config', payload);
    return data.data.config;
  },

  async updateCentralNumbers(payload: Record<string, unknown>) {
    const { data } = await apiClient.patch<ApiEnvelope<Record<string, unknown>>>('/telephony/central-numbers', payload);
    return data.data;
  },

  async testAsteriskConnection(payload?: { ariBaseUrl?: string; ariUsername?: string; ariPassword?: string }) {
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>('/telephony/test-connection', payload || {});
    return data.data;
  },

  async getPjsipConfig() {
    const { data } = await apiClient.get<ApiEnvelope<{ totalActiveExtensions: number; contextInternal: string; pjsipEndpointsConf: string }>>(
      '/telephony/asterisk/pjsip-config'
    );
    return data.data;
  },
};
