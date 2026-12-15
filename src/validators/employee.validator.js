import { z } from 'zod';
import { ACCOUNT_STATUS_LIST } from '../constants/accountStatus.js';
import { WORK_STATUS_LIST } from '../constants/employee.js';
import { ROLE_LIST } from '../constants/roles.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

const tagArraySchema = z
  .array(z.string().trim().min(1).max(40).toUpperCase())
  .max(20);

export const employeeIdParamValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
};

export const createEmployeeValidator = {
  body: z
    .object({
      employeeId: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(30)
        .regex(/^[A-Z0-9_-]+$/, 'Employee code must be alphanumeric')
        .optional(),
      fullName: z.string().trim().min(2).max(80),
      username: z
        .string()
        .trim()
        .toLowerCase()
        .min(3, 'Username must be at least 3 characters')
        .max(30, 'Username cannot exceed 30 characters')
        .regex(/^[a-z0-9_.]+$/, 'Username may only contain letters, numbers, underscore, and period')
        .optional(),
      email: z.string().trim().toLowerCase().email(),
      password: strongPasswordSchema.optional(),
      phone: z.string().trim().min(7).max(20).optional(),
      role: z.enum(ROLE_LIST),
      branchId: objectIdSchema.nullable().optional(),
      teamId: objectIdSchema.nullable().optional(),
      extensionNumber: z.string().trim().min(2).max(20).optional(),
      status: z.enum(ACCOUNT_STATUS_LIST).optional(),
      designation: z.string().trim().max(80).optional(),
      joiningDate: z.coerce.date().optional(),
      maxLeadCapacity: z.number().int().min(1).max(1000).optional(),
      isAvailableForLeads: z.boolean().optional(),
      canMakeCalls: z.boolean().optional(),
      skills: tagArraySchema.optional(),
      languages: tagArraySchema.optional(),
    })
    .strict(),
};

export const updateEmployeeValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      employeeId: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(30)
        .regex(/^[A-Z0-9_-]+$/, 'Employee code must be alphanumeric')
        .optional(),
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: z.string().trim().min(7).max(20).nullable().optional(),
      designation: z.string().trim().max(80).nullable().optional(),
      joiningDate: z.coerce.date().optional(),
      maxLeadCapacity: z.number().int().min(1).max(1000).optional(),
      isAvailableForLeads: z.boolean().optional(),
      canMakeCalls: z.boolean().optional(),
      skills: tagArraySchema.optional(),
      languages: tagArraySchema.optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const assignEmployeeBranchValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      branchId: objectIdSchema,
    })
    .strict(),
};

export const assignEmployeeTeamValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      teamId: objectIdSchema.nullable(),
    })
    .strict(),
};

export const changeEmployeeRoleValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      role: z.enum(ROLE_LIST),
    })
    .strict(),
};

export const updateEmployeeStatusValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(ACCOUNT_STATUS_LIST),
    })
    .strict(),
};

export const resetEmployeePasswordValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      newPassword: strongPasswordSchema,
    })
    .strict(),
};

export const updateEmployeeWorkStatusValidator = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z
    .object({
      workStatus: z.enum(WORK_STATUS_LIST).optional(),
      isAvailableForLeads: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one work status field must be provided',
    }),
};

export const listEmployeesValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    role: z.enum(ROLE_LIST).optional(),
    status: z.enum(ACCOUNT_STATUS_LIST).optional(),
    workStatus: z.enum(WORK_STATUS_LIST).optional(),
    branchId: objectIdSchema.optional(),
    teamId: objectIdSchema.optional(),
    isAvailableForLeads: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
    skill: z.string().trim().toUpperCase().max(40).optional(),
    language: z.string().trim().toUpperCase().max(40).optional(),
    sortBy: z
      .enum(['createdAt', 'fullName', 'joiningDate', 'role', 'activeLeadCount'])
      .optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};
