import { HTTP_STATUS } from '../constants/httpStatus.js';
import { Notification } from '../models/Notification.model.js';
import { emitToUser } from '../realtime/socketServer.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const createNotification = async ({
  organizationId,
  branchId = null,
  recipientId,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  dedupeKey = undefined,
  metadata = null,
}) => {
  if (dedupeKey) {
    const existing = await Notification.findOne({ dedupeKey });
    if (existing) {
      return { notification: existing, duplicate: true };
    }
  }

  const notification = await Notification.create({
    organizationId,
    branchId,
    recipientId,
    type,
    title,
    message,
    entityType,
    entityId,
    ...(dedupeKey ? { dedupeKey } : {}),
    metadata,
  });

  emitToUser(recipientId, 'notification:new', { notification });

  return { notification, duplicate: false };
};

export const listMyNotifications = async ({ actor, query }) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    organizationId: actor.organizationId,
    recipientId: actor._id,
  };

  if (query.isRead !== undefined) filter.isRead = query.isRead;
  if (query.type) filter.type = query.type;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({
      organizationId: actor.organizationId,
      recipientId: actor._id,
      isRead: false,
    }),
  ]);

  return {
    notifications,
    unreadCount,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getUnreadCount = async ({ actor }) => {
  const unreadCount = await Notification.countDocuments({
    organizationId: actor.organizationId,
    recipientId: actor._id,
    isRead: false,
  });

  return { unreadCount };
};

export const markNotificationRead = async ({ actor, notificationId }) => {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Notification not found');
  }

  if (
    String(notification.organizationId) !== String(actor.organizationId) ||
    String(notification.recipientId) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cannot modify another user’s notification'
    );
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return notification;
};

export const markAllNotificationsRead = async ({ actor }) => {
  const result = await Notification.updateMany(
    {
      organizationId: actor.organizationId,
      recipientId: actor._id,
      isRead: false,
    },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return { modifiedCount: result.modifiedCount || 0 };
};

export const deleteNotification = async ({ actor, notificationId }) => {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Notification not found');
  }

  if (
    String(notification.organizationId) !== String(actor.organizationId) ||
    String(notification.recipientId) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cannot delete another user’s notification'
    );
  }

  await Notification.deleteOne({ _id: notification._id });
};
