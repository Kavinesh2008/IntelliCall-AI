import { z } from 'zod';
import { WEEK_DAYS } from '../constants/organization.js';
import {
  TEAM_DISTRIBUTION_STRATEGY_LIST,
  TEAM_STATUS_LIST,
} from '../constants/team.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const timeStringSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm format');

const workingHoursSchema = z
  .object({
    start: timeStringSchema.optional(),
    end: timeStringSchema.optional(),
  })
  .strict();

const capacitySchema = z
  .object({
    maxMembers: z.number().int().min(1).max(500).optional(),
    maxActiveLeads: z.number().int().min(1).max(50000).optional(),
  })
  .strict();

const leadDistributionSchema = z
  .object({
    autoDistributionEnabled: z.boolean().optional(),
    strategy: z.enum(TEAM_DISTRIBUTION_STRATEGY_LIST).optional(),
  })
  .strict();

export const teamIdParamValidator = {
  params: z.object({
    teamId: objectIdSchema,
  }),
};

export const teamMemberParamValidator = {
  params: z.object({
    teamId: objectIdSchema,
    employeeId: objectIdSchema,
  }),
};

export const createTeamValidator = {
  body: z
    .object({
      branchId: objectIdSchema.optional(),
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
      description: z.string().trim().max(500).optional(),
      teamLeaderId: objectIdSchema.nullable().optional(),
      capacity: capacitySchema.optional(),
      workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
      workingHours: workingHoursSchema.optional(),
      leadDistribution: leadDistributionSchema.optional(),
    })
    .strict(),
};

export const updateTeamValidator = {
  params: z.object({
    teamId: objectIdSchema,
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
      description: z.string().trim().max(500).nullable().optional(),
      capacity: capacitySchema.optional(),
      workingDays: z.array(z.enum(WEEK_DAYS)).min(1).max(7).optional(),
      workingHours: workingHoursSchema.optional(),
      leadDistribution: leadDistributionSchema.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const updateTeamStatusValidator = {
  params: z.object({
    teamId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(TEAM_STATUS_LIST),
    })
    .strict(),
};

export const assignTeamLeaderValidator = {
  params: z.object({
    teamId: objectIdSchema,
  }),
  body: z
    .object({
      teamLeaderId: objectIdSchema.nullable(),
    })
    .strict(),
};

export const addTeamMemberValidator = {
  params: z.object({
    teamId: objectIdSchema,
  }),
  body: z
    .object({
      employeeId: objectIdSchema,
      allowReassign: z.boolean().optional(),
    })
    .strict(),
};

export const listTeamsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    status: z.enum(TEAM_STATUS_LIST).optional(),
    branchId: objectIdSchema.optional(),
    teamLeaderId: objectIdSchema.optional(),
    sortBy: z.enum(['createdAt', 'name', 'code', 'status']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
