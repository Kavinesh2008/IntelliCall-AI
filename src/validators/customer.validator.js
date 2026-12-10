import { z } from 'zod';
import {
  CUSTOMER_SOURCE_LIST,
  CUSTOMER_STATUS_LIST,
  CUSTOMER_TYPE_LIST,
  DUPLICATE_REVIEW_STATUS,
} from '../constants/customer.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Phone number must be at least 7 characters')
  .max(20, 'Phone number cannot exceed 20 characters')
  .regex(/^[+\d\s()-]+$/, 'Phone number contains invalid characters');

const addressSchema = z
  .object({
    street: z.string().trim().max(200).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    country: z.string().trim().max(100).optional(),
    postalCode: z.string().trim().max(20).optional(),
  })
  .strict();

const preferencesSchema = z
  .object({
    preferredLanguage: z.string().trim().toUpperCase().max(30).optional(),
    preferredCallTime: z.string().trim().max(60).optional(),
    preferredChannel: z.string().trim().toUpperCase().max(30).optional(),
    doNotDisturb: z.boolean().optional(),
  })
  .strict();

const tagsSchema = z
  .array(z.string().trim().min(1).max(40).toUpperCase())
  .max(25);

export const customerIdParamValidator = {
  params: z.object({
    customerId: objectIdSchema,
  }),
};

export const createCustomerValidator = {
  body: z
    .object({
      branchId: objectIdSchema.optional(),
      assignedTo: objectIdSchema.nullable().optional(),
      name: z.string().trim().min(2).max(150),
      primaryPhone: phoneSchema,
      alternatePhone: phoneSchema.nullable().optional(),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .email()
        .nullable()
        .optional()
        .or(z.literal('')),
      company: z.string().trim().max(150).nullable().optional(),
      location: z.string().trim().max(120).nullable().optional(),
      address: addressSchema.optional(),
      source: z.enum(CUSTOMER_SOURCE_LIST).optional(),
      customerType: z.enum(CUSTOMER_TYPE_LIST).optional(),
      tags: tagsSchema.optional(),
      preferences: preferencesSchema.optional(),
      initialNote: z.string().trim().min(1).max(2000).optional(),
    })
    .strict(),
};

export const updateCustomerValidator = {
  params: z.object({
    customerId: objectIdSchema,
  }),
  body: z
    .object({
      assignedTo: objectIdSchema.nullable().optional(),
      name: z.string().trim().min(2).max(150).optional(),
      primaryPhone: phoneSchema.optional(),
      alternatePhone: phoneSchema.nullable().optional(),
      email: z
        .string()
        .trim()
        .toLowerCase()
        .email()
        .nullable()
        .optional()
        .or(z.literal('')),
      company: z.string().trim().max(150).nullable().optional(),
      location: z.string().trim().max(120).nullable().optional(),
      address: addressSchema.optional(),
      source: z.enum(CUSTOMER_SOURCE_LIST).optional(),
      customerType: z.enum(CUSTOMER_TYPE_LIST).optional(),
      tags: tagsSchema.optional(),
      preferences: preferencesSchema.optional(),
      status: z.enum(CUSTOMER_STATUS_LIST).optional(),
      statusReason: z.string().trim().max(300).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const addCustomerNoteValidator = {
  params: z.object({
    customerId: objectIdSchema,
  }),
  body: z
    .object({
      content: z.string().trim().min(1).max(2000),
    })
    .strict(),
};

export const reviewDuplicateValidator = {
  params: z.object({
    customerId: objectIdSchema,
  }),
  body: z
    .object({
      duplicateReviewStatus: z.enum([
        DUPLICATE_REVIEW_STATUS.FLAGGED,
        DUPLICATE_REVIEW_STATUS.REVIEWED_NOT_DUPLICATE,
      ]),
      note: z.string().trim().max(500).optional(),
    })
    .strict(),
};

export const listCustomersValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    branchId: objectIdSchema.optional(),
    assignedTo: objectIdSchema.optional(),
    status: z.enum(CUSTOMER_STATUS_LIST).optional(),
    customerType: z.enum(CUSTOMER_TYPE_LIST).optional(),
    source: z.enum(CUSTOMER_SOURCE_LIST).optional(),
    tag: z.string().trim().toUpperCase().max(40).optional(),
    duplicateReviewStatus: z
      .enum([
        DUPLICATE_REVIEW_STATUS.NONE,
        DUPLICATE_REVIEW_STATUS.FLAGGED,
        DUPLICATE_REVIEW_STATUS.REVIEWED_NOT_DUPLICATE,
      ])
      .optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'status']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};

export const importCustomersQueryValidator = {
  query: z.object({
    branchId: objectIdSchema.optional(),
  }),
};
