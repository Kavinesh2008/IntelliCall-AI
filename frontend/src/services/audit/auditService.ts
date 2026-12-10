import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, AuditLogRecord, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { makeMeta, mockState } from '../mock/mockDataStore';

export const auditService = {
  async list(params?: Record<string, unknown>): Promise<{ logs: AuditLogRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.action || '').toUpperCase();
      const filtered = mockState.auditLogs.filter((l) => !q || l.action.includes(q));
      return { logs: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ logs: AuditLogRecord[] }>>('/audit-logs', { params });
    return {
      logs: data.data.logs,
      meta: data.meta || makeMeta(data.data.logs.length),
    };
  },
};
