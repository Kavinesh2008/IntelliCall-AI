import { z } from 'zod';
import { ANALYSIS_STATUS_LIST, SENTIMENT_LIST } from '../constants/conversation.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const callIdParamValidator = {
  params: z.object({ callId: objectIdSchema }),
};

export const customerIdParamValidator = {
  params: z.object({ customerId: objectIdSchema }),
};

export const leadIdParamValidator = {
  params: z.object({ leadId: objectIdSchema }),
};

export const employeeDashboardQueryValidator = {
  params: z.object({ employeeId: objectIdSchema.optional() }),
  query: z.object({
    period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM']).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    includeSimulated: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const managementAnalyticsQueryValidator = {
  query: z.object({
    branchId: objectIdSchema.optional(),
    period: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM']).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    includeSimulated: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const listAnalysesValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    customerId: objectIdSchema.optional(),
    status: z.enum(ANALYSIS_STATUS_LIST).optional(),
    sentiment: z.enum(SENTIMENT_LIST).optional(),
  }),
};

export const correctCustomerMemoryValidator = {
  params: z.object({ customerId: objectIdSchema }),
  body: z
    .object({
      field: z.enum(['preferences', 'requirements', 'objections']),
      previousValue: z.string().trim().max(500).optional(),
      correctedValue: z.string().trim().min(1).max(500),
      reason: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const listLeadIntelligenceValidator = {
  query: z.object({
    branchId: objectIdSchema.optional(),
    staleOnly: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};
