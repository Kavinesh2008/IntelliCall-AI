import { z } from 'zod';
import { ACCOUNT_STATUS_LIST } from '../constants/accountStatus.js';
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

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email address');

export const bootstrapSuperAdminValidator = {
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: strongPasswordSchema,
    phone: z.string().trim().min(7).max(20).optional(),
    bootstrapKey: z.string().trim().min(1).optional(),
    organizationName: z.string().trim().min(2).max(120).optional(),
    organizationCode: z
      .string()
      .trim()
      .toUpperCase()
      .min(2)
      .max(30)
      .regex(/^[A-Z0-9_-]+$/, 'Organization code must be alphanumeric/hyphen/underscore')
      .optional(),
  }),
};

export const registerValidator = {
  body: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: emailSchema,
    password: strongPasswordSchema,
    phone: z.string().trim().min(7).max(20).optional(),
    role: z.enum(ROLE_LIST).optional(),
    organizationId: objectIdSchema.optional(),
    branchId: objectIdSchema.optional(),
  }),
};

export const loginValidator = {
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
  }),
};

export const changePasswordValidator = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: strongPasswordSchema,
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: 'New password must be different from the current password',
      path: ['newPassword'],
    }),
};

export const forgotPasswordValidator = {
  body: z.object({
    email: emailSchema,
  }),
};

export const resetPasswordValidator = {
  body: z.object({
    token: z.string().trim().min(10, 'Invalid reset token'),
    newPassword: strongPasswordSchema,
  }),
};

export const updateAccountStatusValidator = {
  params: z.object({
    userId: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(ACCOUNT_STATUS_LIST),
  }),
};
