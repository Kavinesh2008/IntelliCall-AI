import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { makeMeta, mockState } from '../mock/mockDataStore';

export const reportService = {
  async getOverview(params?: Record<string, unknown>) {
    if (isMockDataMode()) {
      return {
        includeSimulatedCalls: true,
        totalCustomers: mockState.customers.length,
        leadsByStatus: [
          { _id: 'INTERESTED', count: 14 },
          { _id: 'FOLLOW_UP', count: 9 },
          { _id: 'CONVERTED', count: 11 },
          { _id: 'ASSIGNED', count: 12 },
        ],
        leadsBySource: [
          { _id: 'WEBSITE', count: 22 },
          { _id: 'REFERRAL', count: 14 },
          { _id: 'CAMPAIGN', count: 10 },
        ],
        callsByStatus: [
          { _id: 'COMPLETED', count: 96, totalDuration: 18420 },
          { _id: 'NO_ANSWER', count: 18, totalDuration: 0 },
        ],
        callsByOutcome: [
          { _id: 'INTERESTED', count: 34 },
          { _id: 'CALLBACK_REQUESTED', count: 26 },
          { _id: 'CONVERTED', count: 11 },
        ],
        followUpsByStatus: [
          { _id: 'COMPLETED', count: 46 },
          { _id: 'PENDING', count: 8 },
        ],
        tasksByStatus: [
          { _id: 'IN_PROGRESS', count: 5 },
          { _id: 'COMPLETED', count: 19 },
        ],
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<Record<string, unknown>>>('/reports/overview', { params });
    return data.data;
  },

  async getBranchReport(params?: Record<string, unknown>): Promise<{ branches: Array<Record<string, unknown>>; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      return {
        branches: mockState.branches.map((b, idx) => ({
          branchId: b._id,
          branchCode: b.code,
          branchName: b.name,
          totalLeads: 24 + idx * 12,
          convertedLeads: 6 + idx * 4,
          conversionRatePercent: 25 + idx * 3,
          totalCalls: 84 + idx * 20,
          completedCalls: 62 + idx * 14,
          avgCallDurationSeconds: 184,
        })),
        meta: makeMeta(mockState.branches.length),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ branches: Array<Record<string, unknown>> }>>(
      '/reports/branches',
      { params }
    );
    return {
      branches: data.data.branches,
      meta: data.meta || makeMeta(data.data.branches.length),
    };
  },

  async getTeamReport(params?: Record<string, unknown>): Promise<{ teams: Array<Record<string, unknown>>; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      return {
        teams: mockState.teams.map((t) => ({
          teamId: t._id,
          teamName: t.name,
          teamCode: t.code,
          totalLeads: 36,
          convertedLeads: 10,
          completedCalls: 72,
        })),
        meta: makeMeta(mockState.teams.length),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ teams: Array<Record<string, unknown>> }>>(
      '/reports/teams',
      { params }
    );
    return {
      teams: data.data.teams,
      meta: data.meta || makeMeta(data.data.teams.length),
    };
  },

  async getEmployeeReport(params?: Record<string, unknown>): Promise<{ employees: Array<Record<string, unknown>>; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      return {
        employees: mockState.users.map((u, idx) => ({
          employeeId: u.employeeId,
          fullName: u.fullName,
          role: u.role,
          totalLeads: 14 + idx * 4,
          convertedLeads: 3 + idx,
          totalCalls: 42 + idx * 10,
          completedCalls: 31 + idx * 8,
        })),
        meta: makeMeta(mockState.users.length),
      };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ employees: Array<Record<string, unknown>> }>>(
      '/reports/employees',
      { params }
    );
    return {
      employees: data.data.employees,
      meta: data.meta || makeMeta(data.data.employees.length),
    };
  },

  async exportCsv(params: Record<string, unknown>): Promise<string> {
    if (isMockDataMode()) {
      return 'Employee ID,Full Name,Role,Total Leads,Converted Leads\nEMP-TC-004,Priya Nair (Demo Telecaller),TELECALLER,18,5\n';
    }
    const { data } = await apiClient.get<string>('/reports/export', {
      params,
      responseType: 'text',
    });
    return data;
  },

  async exportExcel(params: Record<string, unknown>): Promise<Blob> {
    if (isMockDataMode()) {
      return new Blob(['Demo Excel Export'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    const { data } = await apiClient.get<Blob>('/reports/export/excel', {
      params,
      responseType: 'blob',
    });
    return data;
  },

  async exportPdf(params: Record<string, unknown>): Promise<Blob> {
    if (isMockDataMode()) {
      return new Blob(['Demo PDF Export'], { type: 'application/pdf' });
    }
    const { data } = await apiClient.get<Blob>('/reports/export/pdf', {
      params,
      responseType: 'blob',
    });
    return data;
  },
};
