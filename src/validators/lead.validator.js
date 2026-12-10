import { z } from 'zod';
import {
  LEAD_PRIORITY_LIST,
  LEAD_SOURCE_LIST,
  LEAD_STATUS_LIST,
} from '../constants/lead.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const leadIdParamValidator = {
  params: z.object({
    leadId: objectIdSchema,
  }),
};

export const createLeadValidator = {
  body: z
    .object({
      branchId: objectIdSchema.optional(),
      customerId: objectIdSchema,
      title: z.string().trim().min(2).max(160),
      source: z.enum(LEAD_SOURCE_LIST).optional(),
      category: z.string().trim().toUpperCase().max(80).optional(),
      priority: z.enum(LEAD_PRIORITY_LIST).optional(),
      assignedTo: objectIdSchema.nullable().optional(),
      assignedTeamId: objectIdSchema.nullable().optional(),
      expectedValue: z.number().min(0).max(1000000000).optional(),
      requiredSkills: z
        .array(z.string().trim().min(1).max(40).toUpperCase())
        .max(15)
        .optional(),
      preferredLanguage: z.string().trim().toUpperCase().max(30).optional(),
      nextFollowUpAt: z.coerce.date().nullable().optional(),
      initialNote: z.string().trim().min(1).max(2000).optional(),
    })
    .strict(),
};

export const updateLeadValidator = {
  params: z.object({
    leadId: objectIdSchema,
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(160).optional(),
      source: z.enum(LEAD_SOURCE_LIST).optional(),
      category: z.string().trim().toUpperCase().max(80).optional(),
      priority: z.enum(LEAD_PRIORITY_LIST).optional(),
      expectedValue: z.number().min(0).max(1000000000).optional(),
      requiredSkills: z
        .array(z.string().trim().min(1).max(40).toUpperCase())
        .max(15)
        .optional(),
      preferredLanguage: z
        .string()
        .trim()
        .toUpperCase()
        .max(30)
        .nullable()
        .optional(),
      nextFollowUpAt: z.coerce.date().nullable().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const changeLeadStatusValidator = {
  params: z.object({
    leadId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(LEAD_STATUS_LIST),
      reason: z.string().trim().max(300).optional(),
      nextFollowUpAt: z.coerce.date().nullable().optional(),
    })
    .strict(),
};

export const addLeadNoteValidator = {
  params: z.object({
    leadId: objectIdSchema,
  }),
  body: z
    .object({
      content: z.string().trim().min(1).max(2000),
    })
    .strict(),
};

export const listLeadsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    branchId: objectIdSchema.optional(),
    customerId: objectIdSchema.optional(),
    assignedTo: objectIdSchema.optional(),
    assignedTeamId: objectIdSchema.optional(),
    status: z.enum(LEAD_STATUS_LIST).optional(),
    priority: z.enum(LEAD_PRIORITY_LIST).optional(),
    source: z.enum(LEAD_SOURCE_LIST).optional(),
    overdueOnly: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    neglectedDays: z.coerce.number().int().min(1).max(365).optional(),
    sortBy: z
      .enum([
        'createdAt',
        'updatedAt',
        'priorityScore',
        'nextFollowUpAt',
        'expectedValue',
      ])
      .optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};

export const importLeadsQueryValidator = {
  query: z.object({
    branchId: objectIdSchema.optional(),
  }),
};
