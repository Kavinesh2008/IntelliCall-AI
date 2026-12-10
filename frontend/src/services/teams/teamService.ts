import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, AuthUser, PaginationMeta, Team } from '../../types/api';
import { apiClient } from '../api/client';
import { demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const teamService = {
  async list(params?: Record<string, unknown>): Promise<{ teams: Team[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.teams.filter(
        (t) => !q || t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)
      );
      return { teams: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ teams: Team[] }>>('/teams', { params });
    return {
      teams: data.data.teams,
      meta: data.meta || makeMeta(data.data.teams.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<Team> {
    if (isMockDataMode()) {
      const created: Team = {
        _id: `tm_${Date.now()}`,
        organizationId: demoOrgId,
        branchId: String(payload.branchId || mockState.branches[0]._id),
        name: String(payload.name),
        code: String(payload.code).toUpperCase(),
        description: payload.description ? String(payload.description) : null,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
      mockState.teams.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ team: Team }>>('/teams', payload);
    return data.data.team;
  },

  async update(teamId: string, payload: Record<string, unknown>): Promise<Team> {
    if (isMockDataMode()) {
      const idx = mockState.teams.findIndex((t) => t._id === teamId);
      if (idx >= 0) mockState.teams[idx] = { ...mockState.teams[idx], ...payload };
      return mockState.teams[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ team: Team }>>(`/teams/${teamId}`, payload);
    return data.data.team;
  },

  async assignLeader(teamId: string, teamLeaderId: string | null): Promise<Team> {
    if (isMockDataMode()) return this.update(teamId, {});
    const { data } = await apiClient.patch<ApiEnvelope<{ team: Team }>>(`/teams/${teamId}/leader`, { teamLeaderId });
    return data.data.team;
  },

  async getMembers(teamId: string): Promise<{ members: AuthUser[] }> {
    if (isMockDataMode()) {
      return { members: mockState.users.filter((u) => u.teamId === teamId) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ members: AuthUser[] }>>(`/teams/${teamId}/members`);
    return { members: data.data.members };
  },

  async addMember(teamId: string, employeeId: string, allowReassign = true) {
    if (isMockDataMode()) {
      const u = mockState.users.find((x) => x.id === employeeId || x._id === employeeId);
      if (u) u.teamId = teamId;
      return { member: u };
    }
    const { data } = await apiClient.post<ApiEnvelope<{ member: AuthUser }>>(`/teams/${teamId}/members`, {
      employeeId,
      allowReassign,
    });
    return data.data;
  },

  async removeMember(teamId: string, employeeId: string) {
    if (isMockDataMode()) {
      const u = mockState.users.find((x) => x.id === employeeId || x._id === employeeId);
      if (u) u.teamId = null;
      return { member: u };
    }
    const { data } = await apiClient.delete<ApiEnvelope<{ member: AuthUser }>>(
      `/teams/${teamId}/members/${employeeId}`
    );
    return data.data;
  },
};
