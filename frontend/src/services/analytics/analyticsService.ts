import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, PerformanceMetrics } from '../../types/api';
import { apiClient } from '../api/client';
import { mockMetrics } from '../mock/mockDataStore';

export interface AnalyticsDashboardResponse {
  scope: string;
  periodType: string;
  periodStart: string;
  periodEnd: string;
  metrics: PerformanceMetrics;
  callDataBreakdown?: {
    includeSimulatedInMetrics: boolean;
    excludedSimulatedCallsCount: number;
  };
}

export const analyticsService = {
  async getMyDashboard(params?: Record<string, unknown>): Promise<AnalyticsDashboardResponse> {
    if (isMockDataMode()) {
      return {
        scope: 'EMPLOYEE',
        periodType: String(params?.period || 'MONTHLY'),
        periodStart: new Date(Date.now() - 86400000 * 30).toISOString(),
        periodEnd: new Date().toISOString(),
        metrics: mockMetrics,
        callDataBreakdown: { includeSimulatedInMetrics: true, excludedSimulatedCallsCount: 0 },
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<AnalyticsDashboardResponse>>('/analytics/me', { params });
    return data.data;
  },

  async getManagementOverview(params?: Record<string, unknown>): Promise<AnalyticsDashboardResponse> {
    if (isMockDataMode()) {
      return {
        scope: 'ORGANIZATION',
        periodType: String(params?.period || 'MONTHLY'),
        periodStart: new Date(Date.now() - 86400000 * 30).toISOString(),
        periodEnd: new Date().toISOString(),
        metrics: {
          ...mockMetrics,
          totalAssignedLeads: mockMetrics.totalAssignedLeads * 4,
          totalCalls: mockMetrics.totalCalls * 4,
          completedCalls: mockMetrics.completedCalls * 4,
          convertedLeads: mockMetrics.convertedLeads * 4,
        },
        callDataBreakdown: { includeSimulatedInMetrics: true, excludedSimulatedCallsCount: 0 },
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<AnalyticsDashboardResponse>>('/analytics/overview', { params });
    return data.data;
  },

  async getEmployeeDashboard(employeeId: string, params?: Record<string, unknown>): Promise<AnalyticsDashboardResponse> {
    if (isMockDataMode()) {
      return this.getMyDashboard(params);
    }
    const { data } = await apiClient.get<ApiEnvelope<AnalyticsDashboardResponse>>(
      `/analytics/employees/${employeeId}`,
      { params }
    );
    return data.data;
  },
};
