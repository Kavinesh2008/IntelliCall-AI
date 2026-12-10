import { z } from 'zod';
import {
  BILLING_CYCLE_LIST,
  ORGANIZATION_STATUS_LIST,
  SUBSCRIPTION_PLAN_LIST,
  SUBSCRIPTION_STATUS_LIST,
  WEEK_DAYS,
} from '../constants/organization.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const timeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format');

const addressSchema = z
  .object({
    street: z.string().trim().max(200).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    country: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(20).optional(),
  })
  .strict();

const settingsSchema = z
  .object({
    defaultTimezone: z.string().trim().min(2).max(60).optional(),
    workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
    workingHours: z
      .object({
        start: timeStringSchema.optional(),
        end: timeStringSchema.optional(),
      })
      .strict()
      .optional(),
    callRecordingEnabled: z.boolean().optional(),
    recordingRetentionDays: z.number().int().min(1).max(3650).optional(),
    allowAutoLeadAssignment: z.boolean().optional(),
    defaultMaxLeadsPerTelecaller: z.number().int().min(1).max(1000).optional(),
  })
  .strict();

const subscriptionSchema = z
  .object({
    plan: z.enum(SUBSCRIPTION_PLAN_LIST).optional(),
    status: z.enum(SUBSCRIPTION_STATUS_LIST).optional(),
    billingCycle: z.enum(BILLING_CYCLE_LIST).optional(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().nullable().optional(),
  })
  .strict();

const limitsSchema = z
  .object({
    maxBranches: z.number().int().min(1).max(10000).optional(),
    maxEmployees: z.number().int().min(1).max(1000000).optional(),
    maxTeams: z.number().int().min(1).max(100000).optional(),
    maxMonthlyCalls: z.number().int().min(0).max(100000000).optional(),
  })
  .strict();

export const organizationIdParamValidator = {
  params: z.object({
    organizationId: objectIdSchema,
  }),
};

export const createOrganizationValidator = {
  body: z
    .object({
      name: z.string().trim().min(2).max(150),
      code: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(30)
        .regex(
          /^[A-Z0-9_-]+$/,
          'Code may only contain uppercase letters, digits, hyphens, and underscores'
        ),
      industry: z.string().trim().toUpperCase().min(2).max(80).optional(),
      contactEmail: z.string().trim().toLowerCase().email(),
      contactPhone: z.string().trim().min(7).max(20),
      website: z.string().trim().url().optional().or(z.literal('')),
      address: addressSchema.optional(),
      settings: settingsSchema.optional(),
      subscription: subscriptionSchema.optional(),
      limits: limitsSchema.optional(),
    })
    .strict(),
};

export const updateOrganizationValidator = {
  params: z.object({
    organizationId: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(150).optional(),
      code: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(30)
        .regex(
          /^[A-Z0-9_-]+$/,
          'Code may only contain uppercase letters, digits, hyphens, and underscores'
        )
        .optional(),
      industry: z.string().trim().toUpperCase().min(2).max(80).optional(),
      contactEmail: z.string().trim().toLowerCase().email().optional(),
      contactPhone: z.string().trim().min(7).max(20).optional(),
      website: z.string().trim().url().nullable().optional().or(z.literal('')),
      address: addressSchema.optional(),
      subscription: subscriptionSchema.optional(),
      limits: limitsSchema.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const updateOrganizationSettingsValidator = {
  params: z.object({
    organizationId: objectIdSchema,
  }),
  body: settingsSchema.refine((data) => Object.keys(data).length > 0, {
    message: 'At least one setting must be provided',
  }),
};

export const updateOrganizationStatusValidator = {
  params: z.object({
    organizationId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(ORGANIZATION_STATUS_LIST),
    })
    .strict(),
};

export const listOrganizationsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    status: z.enum(ORGANIZATION_STATUS_LIST).optional(),
    industry: z.string().trim().toUpperCase().max(80).optional(),
    sortBy: z.enum(['createdAt', 'name', 'code', 'status']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
