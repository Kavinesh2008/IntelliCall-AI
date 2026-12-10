import { z } from 'zod';
import { DISTRIBUTION_STRATEGY_LIST } from '../constants/lead.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const autoAssignLeadValidator = {
  body: z
    .object({
      leadId: objectIdSchema,
      teamId: objectIdSchema.optional(),
      strategy: z.enum(DISTRIBUTION_STRATEGY_LIST).optional(),
      respectWorkingHours: z.boolean().optional(),
      reason: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const manualAssignLeadValidator = {
  body: z
    .object({
      leadId: objectIdSchema,
      assignedTo: objectIdSchema,
      reason: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const bulkAssignLeadsValidator = {
  body: z
    .object({
      leadIds: z.array(objectIdSchema).min(1).max(100),
      assignedTo: objectIdSchema.optional(),
      strategy: z.enum(DISTRIBUTION_STRATEGY_LIST).optional(),
      teamId: objectIdSchema.optional(),
      respectWorkingHours: z.boolean().optional(),
      reason: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const rebalanceLeadsValidator = {
  body: z
    .object({
      branchId: objectIdSchema.optional(),
      teamId: objectIdSchema.optional(),
      strategy: z.enum(DISTRIBUTION_STRATEGY_LIST).optional(),
      limit: z.number().int().min(1).max(200).optional(),
      respectWorkingHours: z.boolean().optional(),
    })
    .strict(),
};

export const eligibilityQueryValidator = {
  query: z.object({
    branchId: objectIdSchema.optional(),
    teamId: objectIdSchema.optional(),
    strategy: z.enum(DISTRIBUTION_STRATEGY_LIST).optional(),
    requiredSkills: z.string().trim().optional(),
    preferredLanguage: z.string().trim().toUpperCase().optional(),
    respectWorkingHours: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const leadAssignmentHistoryParamValidator = {
  params: z.object({
    leadId: objectIdSchema,
  }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};
