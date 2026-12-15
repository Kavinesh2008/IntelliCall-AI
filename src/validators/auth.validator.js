import { z } from 'zod';
import { ACCOUNT_STATUS_LIST } from '../constants/accountStatus.js';
import { ROLE_LIST } from '../constants/roles.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const COMMON_WEAK_PASSWORDS = new Set([
  'password@123',
  'password@1234',
  'admin@123456',
  'qwerty@12345',
  'welcome@1234',
  '123456789012',
]);

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

const enterprisePasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')
  .refine((val) => !COMMON_WEAK_PASSWORDS.has(val.toLowerCase()), {
    message: 'Password is too common. Please choose a stronger password.',
  });

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(30, 'Username cannot exceed 30 characters')
  .regex(/^[a-z0-9_.]+$/, 'Username may only contain letters, numbers, underscore, and period');

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{7,18}$/, 'Please enter a valid phone number');

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Invalid email address');

export const signupSuperAdminValidator = {
  body: z
    .object({
      organizationName: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
      organizationCode: z
        .string()
        .trim()
        .toUpperCase()
        .min(2)
        .max(30)
        .regex(/^[A-Z0-9_-]+$/, 'Organization code must be alphanumeric/hyphen/underscore')
        .optional(),
      fullName: z
        .string()
        .trim()
        .min(2, 'Full name must be at least 2 characters')
        .max(80, 'Full name cannot exceed 80 characters')
        .regex(/^[^\x00-\x1F\x7F]+$/, 'Full name contains invalid characters'),
      username: usernameSchema,
      email: emailSchema,
      phone: phoneSchema,
      password: enterprisePasswordSchema,
      acceptTerms: z.literal(true, {
        errorMap: () => ({ message: 'You must accept the Terms and Conditions' }),
      }),
    })
    .strict(),
};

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
  body: z
    .object({
      identifier: z.string().trim().min(1, 'Email or username is required').optional(),
      email: z.string().trim().toLowerCase().optional(),
      password: z.string().min(1, 'Password is required'),
    })
    .refine((data) => Boolean(data.identifier || data.email), {
      message: 'Email or username is required',
      path: ['identifier'],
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

export const acceptInvitationValidator = {
  body: z.object({
    token: z.string().trim().min(16, 'Invalid invitation token'),
    password: strongPasswordSchema,
  }),
};

export const refreshTokenValidator = {
  body: z
    .object({
      refreshToken: z.string().trim().min(10).optional(),
    })
    .optional(),
};
