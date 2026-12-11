import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Pagination } from '../../components/common/Pagination';
import { useToast } from '../../contexts/ToastContext';
import { normalizeApiError } from '../../services/api/error';
import { notificationService } from '../../services/notifications/notificationService';
import type { NotificationRecord, PaginationMeta } from '../../types/api';
import { formatRelative } from '../../utils/format';

export const NotificationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NotificationRecord | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationService.list({
        page,
        limit: 12,
        ...(filterUnread ? { isRead: 'false' } : {}),
      });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      setMeta(res.meta);
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, filterUnread]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (n: NotificationRecord) => {
    try {
      await notificationService.markRead(n._id);
      await loadNotifications();
    } catch (err) {
      showToast({ title: 'Error', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      showToast({ title: 'All notifications marked as read', variant: 'success' });
      await loadNotifications();
    } catch (err) {
      showToast({ title: 'Error', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await notificationService.remove(deleteTarget._id);
      showToast({ title: 'Notification removed', variant: 'info' });
      setDeleteTarget(null);
      await loadNotifications();
    } catch (err) {
      showToast({ title: 'Error', description: normalizeApiError(err).message, variant: 'error' });
    }
  };

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={loadNotifications} />}

      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={!filterUnread ? 'primary' : 'secondary'}
              onClick={() => {
                setPage(1);
                setFilterUnread(false);
              }}
            >
              All Alerts
            </Button>
            <Button
              size="sm"
              variant={filterUnread ? 'primary' : 'secondary'}
              onClick={() => {
                setPage(1);
                setFilterUnread(true);
              }}
            >
              Unread ({unreadCount})
            </Button>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            leftIcon={<CheckCheck className="h-4 w-4 text-[#20E58B]" />}
          >
            Mark All Read
          </Button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-[#9BAAA2]">Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="You're all caught up"
            description="Notifications are created when leads are assigned, follow-ups approach, or tasks are updated."
          />
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
                  n.isRead
                    ? 'border-white/[0.06] bg-[#0B100E]/60'
                    : 'border-[#00C878]/35 bg-[#00C878]/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.isRead ? 'neutral' : 'emerald'}>{n.type}</Badge>
                    <span className="text-[11px] text-[#9BAAA2]">{formatRelative(n.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-[#F5F8F6]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#9BAAA2]">{n.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!n.isRead && (
                    <Button size="sm" variant="secondary" onClick={() => handleMarkRead(n)}>
                      Mark Read
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(n)}
                    className="rounded-lg p-2 text-[#9BAAA2] hover:bg-white/5 hover:text-rose-300"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination meta={meta} onPageChange={setPage} />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Notification"
        message="Remove this notification from your inbox?"
        confirmLabel="Delete"
      />
    </div>
  );
};
