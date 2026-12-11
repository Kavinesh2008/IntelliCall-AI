import { z } from 'zod';
import { NOTIFICATION_TYPE_LIST } from '../constants/notification.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const notificationIdParamValidator = {
  params: z.object({ notificationId: objectIdSchema }),
};

export const listNotificationsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    type: z.enum(NOTIFICATION_TYPE_LIST).optional(),
    isRead: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const reportQueryValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    teamId: objectIdSchema.optional(),
    employeeId: objectIdSchema.optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    includeSimulated: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    reportType: z.enum(['employees', 'branches', 'teams', 'overview']).optional(),
  }),
};

export const listAuditLogsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    actorId: objectIdSchema.optional(),
    action: z.string().trim().max(80).optional(),
    entityType: z.string().trim().max(80).optional(),
    entityId: z.string().trim().max(80).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  }),
};
