import { isMockDataMode } from '../../config/env';
import type { ApiEnvelope, NotificationRecord, PaginationMeta } from '../../types/api';
import { apiClient } from '../api/client';
import { makeMeta, mockState } from '../mock/mockDataStore';

export const notificationService = {
  async list(params?: Record<string, unknown>): Promise<{
    notifications: NotificationRecord[];
    unreadCount: number;
    meta: PaginationMeta;
  }> {
    if (isMockDataMode()) {
      const filtered = mockState.notifications.filter(
        (n) => params?.isRead === undefined || n.isRead === (params.isRead === 'true')
      );
      return {
        notifications: filtered,
        unreadCount: mockState.notifications.filter((n) => !n.isRead).length,
        meta: makeMeta(filtered.length),
      };
    }
    const { data } = await apiClient.get<
      ApiEnvelope<{ notifications: NotificationRecord[]; unreadCount: number }>
    >('/notifications', { params });
    return {
      notifications: data.data.notifications,
      unreadCount: data.data.unreadCount,
      meta: data.meta || makeMeta(data.data.notifications.length),
    };
  },

  async getUnreadCount(): Promise<number> {
    if (isMockDataMode()) {
      return mockState.notifications.filter((n) => !n.isRead).length;
    }
    const { data } = await apiClient.get<ApiEnvelope<{ unreadCount: number }>>('/notifications/unread-count');
    return data.data.unreadCount;
  },

  async markRead(notificationId: string): Promise<NotificationRecord> {
    if (isMockDataMode()) {
      const item = mockState.notifications.find((n) => n._id === notificationId);
      if (item) item.isRead = true;
      return item || mockState.notifications[0];
    }
    const { data } = await apiClient.patch<ApiEnvelope<{ notification: NotificationRecord }>>(
      `/notifications/${notificationId}/read`
    );
    return data.data.notification;
  },

  async markAllRead(): Promise<void> {
    if (isMockDataMode()) {
      mockState.notifications.forEach((n) => {
        n.isRead = true;
      });
      return;
    }
    await apiClient.patch('/notifications/read-all');
  },

  async remove(notificationId: string): Promise<void> {
    if (isMockDataMode()) {
      const idx = mockState.notifications.findIndex((n) => n._id === notificationId);
      if (idx >= 0) mockState.notifications.splice(idx, 1);
      return;
    }
    await apiClient.delete(`/notifications/${notificationId}`);
  },
};
