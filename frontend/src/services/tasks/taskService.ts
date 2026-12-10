import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, PaginationMeta, TaskRecord } from '../../types/api';
import { apiClient } from '../api/client';
import { demoBranchId, demoOrgId, makeMeta, mockState } from '../mock/mockDataStore';

export const taskService = {
  async list(params?: Record<string, unknown>): Promise<{ tasks: TaskRecord[]; meta: PaginationMeta }> {
    if (isMockDataMode()) {
      const q = String(params?.search || '').toLowerCase();
      const filtered = mockState.tasks.filter(
        (t) =>
          (!q || t.title.toLowerCase().includes(q)) &&
          (!params?.status || t.status === params.status) &&
          (!params?.priority || t.priority === params.priority)
      );
      return { tasks: filtered, meta: makeMeta(filtered.length) };
    }
    const { data } = await apiClient.get<ApiEnvelope<{ tasks: TaskRecord[] }>>('/tasks', { params });
    return {
      tasks: data.data.tasks,
      meta: data.meta || makeMeta(data.data.tasks.length),
    };
  },

  async create(payload: Record<string, unknown>): Promise<TaskRecord> {
    if (isMockDataMode()) {
      const created: TaskRecord = {
        _id: `tsk_${Date.now()}`,
        taskCode: `TSK-${Math.floor(100 + Math.random() * 899)}`,
        organizationId: demoOrgId,
        branchId: demoBranchId,
        title: String(payload.title),
        description: payload.description ? String(payload.description) : null,
        priority: String(payload.priority || 'MEDIUM'),
        status: 'TODO',
        dueDate: String(payload.dueDate),
        comments: [],
        createdAt: new Date().toISOString(),
      };
      mockState.tasks.unshift(created);
      return created;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ task: TaskRecord }>>('/tasks', payload);
    return data.data.task;
  },

  async update(taskId: string, payload: Record<string, unknown>): Promise<TaskRecord> {
    if (isMockDataMode()) {
      const idx = mockState.tasks.findIndex((t) => t._id === taskId);
      if (idx >= 0) mockState.tasks[idx] = { ...mockState.tasks[idx], ...payload };
      return mockState.tasks[Math.max(0, idx)];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ task: TaskRecord }>>(`/tasks/${taskId}`, payload);
    return data.data.task;
  },

  async addComment(taskId: string, content: string): Promise<TaskRecord> {
    if (isMockDataMode()) {
      const t = mockState.tasks.find((x) => x._id === taskId) || mockState.tasks[0];
      t.comments = [...(t.comments || []), { content, createdAt: new Date().toISOString() }];
      return t;
    }
    const { data } = await apiClient.post<ApiEnvelope<{ task: TaskRecord }>>(`/tasks/${taskId}/comments`, {
      content,
    });
    return data.data.task;
  },
};
