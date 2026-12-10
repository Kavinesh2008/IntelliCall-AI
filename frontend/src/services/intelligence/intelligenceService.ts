import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, CallAnalysisRecord, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { makeMeta, mockState } from '../mock/mockDataStore';

export const intelligenceService = {
  async listCallAnalyses(params?: Record<string, unknown>): Promise<{ analyses: CallAnalysisRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const filtered = mockState.analyses.filter(
        (a) => (!params?.sentiment || a.sentiment === params.sentiment) && (!params?.status || a.status === params.status)
      );
      return { analyses: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ analyses: CallAnalysisRecord[] }>>('/conversations', { params });
    return {
      analyses: data.data.analyses,
      meta: data.meta || makeMeta(data.data.analyses.length),
    };
  },

  async queueCallAnalysis(callId: string) {
    if (isMockDataMode()) {
      return { analysis: mockState.analyses[0], alreadyCompleted: true };
    }
    const { data } = await apiClient.post<ApiEnvelope<Record<string, unknown>>>(
      `/conversations/calls/${callId}/analyze`
    );
    return data.data;
  },

  async getPreCallBrief(customerId: string) {
    if (isMockDataMode()) {
      const cust = mockState.customers.find((c) => c._id === customerId) || mockState.customers[0];
      return {
        customer: {
          id: cust._id,
          customerCode: cust.customerCode,
          name: cust.name,
          primaryPhone: cust.primaryPhone,
          company: cust.company,
          status: cust.status,
          preferences: cust.preferences,
          importantNotes: cust.notes || [],
        },
        memory: {
          recentSummaries: mockState.analyses.map((a) => ({
            summary: a.summary,
            sentiment: a.sentiment,
            occurredAt: a.createdAt,
          })),
          requirements: [{ text: 'Multi-branch role isolation', sourceType: 'CALL_ANALYSIS', recordedAt: cust.createdAt }],
          objections: [{ text: 'Recording storage retention cost check', sourceType: 'CALL_ANALYSIS', recordedAt: cust.createdAt }],
          commitments: [{ text: 'Send enterprise SLA PDF & quote', sourceType: 'CALL_ANALYSIS', recordedAt: cust.createdAt }],
          preferences: [{ text: `Preferred language: ${cust.preferences?.preferredLanguage || 'ENGLISH'}`, sourceType: 'CUSTOMER_NOTE', recordedAt: cust.createdAt }],
          previousOutcomes: [{ outcome: 'INTERESTED', notes: 'Requested commercial quote', occurredAt: cust.updatedAt }],
          pendingActions: mockState.followUps.map((f) => ({
            followUpId: f._id,
            scheduledAt: f.scheduledAt,
            priority: f.priority,
            notes: f.notes,
          })),
          corrections: [],
        },
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>(
      `/customer-memory/${customerId}/pre-call-brief`
    );
    return data.data;
  },

  async correctCustomerMemory(
    customerId: string,
    payload: { field: 'preferences' | 'requirements' | 'objections'; correctedValue: string; reason?: string }
  ) {
    if (isMockDataMode()) {
      return { message: 'Demo mode: memory correction recorded' };
    }
    const { data } = await apiClient.patch<ApiEnvelope<Record<string, unknown>>>(
      `/customer-memory/${customerId}/corrections`,
      payload
    );
    return data.data;
  },

  async listPrioritizedLeads(params?: Record<string, unknown>) {
    if (isMockDataMode()) {
      return {
        leads: mockState.leads.map((l) => ({
          leadId: l._id,
          leadCode: l.leadCode,
          title: l.title,
          status: l.status,
          intelligence: {
            priorityScore: l.priorityScore || 75,
            priorityCategory: l.priority === 'URGENT' ? 'HOT' : 'HIGH',
            recommendedNextAction: 'Follow up with commercial proposal',
            isStale: false,
            scoringModelType: 'RULE_BASED_HEURISTIC',
          },
        })),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ leads: unknown[] }>>('/analytics/leads', { params });
    return data.data;
  },
};
