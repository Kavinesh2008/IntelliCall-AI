import { z } from 'zod';
import { CALL_OUTCOME_LIST } from '../constants/call.js';
import {
  FOLLOWUP_PRIORITY_LIST,
  FOLLOWUP_STATUS_LIST,
} from '../constants/followUp.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const followUpIdParamValidator = {
  params: z.object({
    followUpId: objectIdSchema,
  }),
};

export const createFollowUpValidator = {
  body: z
    .object({
      leadId: objectIdSchema,
      callId: objectIdSchema.optional(),
      assignedTo: objectIdSchema.optional(),
      scheduledAt: z.coerce.date(),
      priority: z.enum(FOLLOWUP_PRIORITY_LIST).optional(),
      outcome: z.enum(CALL_OUTCOME_LIST).optional(),
      notes: z.string().trim().max(2000).optional(),
      dedupeKey: z.string().trim().max(150).optional(),
    })
    .strict(),
};

export const completeFollowUpValidator = {
  params: z.object({
    followUpId: objectIdSchema,
  }),
  body: z
    .object({
      completionNotes: z.string().trim().max(2000).optional(),
      outcome: z.enum(CALL_OUTCOME_LIST).optional(),
    })
    .strict(),
};

export const rescheduleFollowUpValidator = {
  params: z.object({
    followUpId: objectIdSchema,
  }),
  body: z
    .object({
      scheduledAt: z.coerce.date(),
      notes: z.string().trim().max(2000).optional(),
      priority: z.enum(FOLLOWUP_PRIORITY_LIST).optional(),
    })
    .strict(),
};

export const escalateFollowUpValidator = {
  params: z.object({
    followUpId: objectIdSchema,
  }),
  body: z
    .object({
      escalatedTo: objectIdSchema,
      notes: z.string().trim().max(1000).optional(),
    })
    .strict(),
};

export const listFollowUpsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    leadId: objectIdSchema.optional(),
    customerId: objectIdSchema.optional(),
    assignedTo: objectIdSchema.optional(),
    status: z.enum(FOLLOWUP_STATUS_LIST).optional(),
    priority: z.enum(FOLLOWUP_PRIORITY_LIST).optional(),
    overdueOnly: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    sortBy: z.enum(['scheduledAt', 'createdAt', 'priority']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
