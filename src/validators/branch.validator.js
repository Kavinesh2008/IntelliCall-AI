import { z } from 'zod';
import { BRANCH_STATUS_LIST } from '../constants/branch.js';
import { WEEK_DAYS } from '../constants/organization.js';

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

const workingHoursSchema = z
  .object({
    start: timeStringSchema.optional(),
    end: timeStringSchema.optional(),
  })
  .strict();

const branchSettingsSchema = z
  .object({
    callRecordingEnabled: z.boolean().optional(),
    allowAutoLeadAssignment: z.boolean().optional(),
    maxLeadsPerTelecaller: z.number().int().min(1).max(1000).optional(),
  })
  .strict();

export const branchIdParamValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
};

export const createBranchValidator = {
  body: z
    .object({
      name: z.string().trim().min(2).max(120),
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
      email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
      phone: z.string().trim().min(7).max(20),
      address: addressSchema.optional(),
      managerId: objectIdSchema.nullable().optional(),
      timezone: z.string().trim().min(2).max(60).optional(),
      workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
      workingHours: workingHoursSchema.optional(),
      settings: branchSettingsSchema.optional(),
    })
    .strict(),
};

export const updateBranchValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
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
      email: z
        .string()
        .trim()
        .toLowerCase()
        .email()
        .nullable()
        .optional()
        .or(z.literal('')),
      phone: z.string().trim().min(7).max(20).optional(),
      address: addressSchema.optional(),
      timezone: z.string().trim().min(2).max(60).optional(),
      workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
      workingHours: workingHoursSchema.optional(),
      settings: branchSettingsSchema.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const updateBranchSettingsValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
  body: z
    .object({
      timezone: z.string().trim().min(2).max(60).optional(),
      workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
      workingHours: workingHoursSchema.optional(),
      settings: branchSettingsSchema.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one setting must be provided',
    }),
};

export const updateBranchStatusValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(BRANCH_STATUS_LIST),
    })
    .strict(),
};

export const assignBranchManagerValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
  body: z
    .object({
      managerId: objectIdSchema.nullable(),
    })
    .strict(),
};

export const assignBranchAdminValidator = {
  params: z.object({
    branchId: objectIdSchema,
  }),
  body: z
    .object({
      adminId: objectIdSchema.nullable(),
    })
    .strict(),
};

export const listBranchesValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    status: z.enum(BRANCH_STATUS_LIST).optional(),
    city: z.string().trim().max(100).optional(),
    sortBy: z.enum(['createdAt', 'name', 'code', 'status']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
