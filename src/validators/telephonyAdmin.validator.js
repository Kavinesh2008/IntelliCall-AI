import { z } from 'zod';
import { TELEPHONY_PROVIDER_LIST } from '../constants/call.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

const centralLineSchema = z
  .object({
    number: z.string().trim().min(5).max(25),
    label: z.string().trim().max(80).optional(),
    isActive: z.boolean().optional(),
    routingMode: z.enum(['QUEUE', 'ROUND_ROBIN', 'BRANCH_DEFAULT', 'EXTENSION']).optional(),
    defaultBranchId: objectIdSchema.nullable().optional(),
    callerIdName: z.string().trim().max(60).optional(),
  })
  .strict();

export const updateTelephonyConfigValidator = {
  body: z
    .object({
      activeProvider: z.enum(TELEPHONY_PROVIDER_LIST).optional(),
      asterisk: z
        .object({
          host: z.string().trim().max(150).optional(),
          ariBaseUrl: z.string().trim().max(255).optional(),
          ariUsername: z.string().trim().max(100).optional(),
          ariPassword: z.string().trim().max(200).optional(),
          ariAppName: z.string().trim().max(80).optional(),
          amiPort: z.coerce.number().int().min(1).max(65535).optional(),
          amiUsername: z.string().trim().max(100).optional(),
          amiPassword: z.string().trim().max(200).optional(),
          wssUrl: z.string().trim().max(255).optional(),
          sipDomain: z.string().trim().max(150).optional(),
          stunServers: z.array(z.string().trim().min(3).max(200)).max(6).optional(),
          contextInternal: z.string().trim().max(80).optional(),
          contextInbound: z.string().trim().max(80).optional(),
          contextOutbound: z.string().trim().max(80).optional(),
          dtlsSrtpEnabled: z.boolean().optional(),
          webhookSecret: z.string().trim().max(200).optional(),
        })
        .strict()
        .optional(),
      sipTrunk: z
        .object({
          configured: z.boolean().optional(),
          providerName: z.string().trim().max(100).optional(),
          sipHost: z.string().trim().max(150).optional(),
          sipUsername: z.string().trim().max(100).optional(),
          sipPassword: z.string().trim().max(200).optional(),
          status: z.enum(['NOT_CONFIGURED', 'CONFIGURED', 'VERIFIED']).optional(),
        })
        .strict()
        .optional(),
      recording: z
        .object({
          enabledForInternal: z.boolean().optional(),
          enabledForExternal: z.boolean().optional(),
          storageAdapter: z.enum(['local-ref', 'local-fs', 's3']).optional(),
          retentionDays: z.coerce.number().int().min(1).max(3650).optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
};

export const updateCentralNumbersValidator = {
  body: z
    .object({
      centralInboundNumber: centralLineSchema.optional(),
      centralOutboundNumber: centralLineSchema.optional(),
    })
    .strict()
    .refine(
      (body) => Boolean(body.centralInboundNumber || body.centralOutboundNumber),
      {
        message: 'At least one of centralInboundNumber or centralOutboundNumber must be provided',
      }
    ),
};

export const testAsteriskConnectionValidator = {
  body: z
    .object({
      ariBaseUrl: z.string().trim().max(255).optional(),
      ariUsername: z.string().trim().max(100).optional(),
      ariPassword: z.string().trim().max(200).optional(),
    })
    .strict()
    .optional(),
};

export const assignExtensionValidator = {
  body: z
    .object({
      employeeId: objectIdSchema,
      extensionNumber: z
        .string()
        .trim()
        .regex(/^\d{3,6}$/, 'Extension number must be 3 to 6 digits')
        .optional(),
      webrtcEnabled: z.boolean().optional(),
      replaceExisting: z.boolean().optional(),
    })
    .strict(),
};

export const extensionIdParamValidator = {
  params: z.object({
    extensionId: objectIdSchema,
  }),
};

export const deactivateExtensionValidator = {
  params: z.object({
    extensionId: objectIdSchema,
  }),
  body: z
    .object({
      reason: z.string().trim().max(300).optional(),
    })
    .strict()
    .optional(),
};

export const listExtensionsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    search: z.string().trim().max(80).optional(),
  }),
};
