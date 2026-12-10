import { z } from 'zod';
import { TASK_PRIORITY_LIST, TASK_STATUS_LIST } from '../constants/task.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const taskIdParamValidator = {
  params: z.object({
    taskId: objectIdSchema,
  }),
};

export const createTaskValidator = {
  body: z
    .object({
      assignedTo: objectIdSchema.optional(),
      relatedLeadId: objectIdSchema.optional(),
      relatedCustomerId: objectIdSchema.optional(),
      relatedCallId: objectIdSchema.optional(),
      title: z.string().trim().min(2).max(160),
      description: z.string().trim().max(2000).optional(),
      priority: z.enum(TASK_PRIORITY_LIST).optional(),
      dueDate: z.coerce.date(),
    })
    .strict(),
};

export const updateTaskValidator = {
  params: z.object({
    taskId: objectIdSchema,
  }),
  body: z
    .object({
      assignedTo: objectIdSchema.optional(),
      title: z.string().trim().min(2).max(160).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      priority: z.enum(TASK_PRIORITY_LIST).optional(),
      dueDate: z.coerce.date().optional(),
      status: z.enum(TASK_STATUS_LIST).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const addTaskCommentValidator = {
  params: z.object({
    taskId: objectIdSchema,
  }),
  body: z
    .object({
      content: z.string().trim().min(1).max(1500),
    })
    .strict(),
};

export const listTasksValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    assignedTo: objectIdSchema.optional(),
    status: z.enum(TASK_STATUS_LIST).optional(),
    priority: z.enum(TASK_PRIORITY_LIST).optional(),
    overdueOnly: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    search: z.string().trim().max(100).optional(),
    sortBy: z.enum(['dueDate', 'createdAt', 'priority']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
