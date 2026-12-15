import { z } from 'zod';
import {
  CALL_OUTCOME_LIST,
  CALL_STATUS_LIST,
  TELEPHONY_PROVIDER_LIST,
} from '../constants/call.js';
import { FOLLOWUP_PRIORITY_LIST } from '../constants/followUp.js';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid MongoDB ObjectId');

export const callIdParamValidator = {
  params: z.object({
    callId: objectIdSchema,
  }),
};

export const initiateInternalCallValidator = {
  body: z
    .object({
      targetExtension: z.string().trim().regex(/^\d{3,6}$/).optional(),
      targetUserId: objectIdSchema.optional(),
      notes: z.string().trim().max(1000).optional(),
      webrtcOffer: z.any().optional(),
    })
    .strict()
    .refine((body) => Boolean(body.targetExtension || body.targetUserId), {
      message: 'targetExtension or targetUserId is required',
    }),
};

export const updateInternalCallStatusValidator = {
  params: z.object({
    callId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(CALL_STATUS_LIST),
      durationSeconds: z.number().int().min(0).max(86400).optional(),
      failureReason: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const initiateCallValidator = {
  body: z
    .object({
      leadId: objectIdSchema.optional(),
      customerNumber: z.string().trim().min(7).max(25).optional(),
      branchId: objectIdSchema.optional(),
      callerNumber: z.string().trim().min(7).max(20).optional(),
      recordingConsent: z.boolean().optional(),
      enableRecording: z.boolean().optional(),
      notes: z.string().trim().max(2000).optional(),
    })
    .strict()
    .refine((body) => Boolean(body.leadId || body.customerNumber), {
      message: 'Either leadId or customerNumber is required to initiate a call',
    }),
};

export const simulateMockCallStatusValidator = {
  params: z.object({
    callId: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(CALL_STATUS_LIST),
      durationSeconds: z.number().int().min(0).max(86400).optional(),
      simulateRecording: z.boolean().optional(),
      failureReason: z.string().trim().max(300).optional(),
      eventKey: z.string().trim().max(150).optional(),
    })
    .strict(),
};

export const submitCallOutcomeValidator = {
  params: z.object({
    callId: objectIdSchema,
  }),
  body: z
    .object({
      outcome: z.enum(CALL_OUTCOME_LIST),
      notes: z.string().trim().max(2000).optional(),
      customerResponseSummary: z.string().trim().max(1000).optional(),
      nextFollowUpAt: z.coerce.date().optional(),
      followUpPriority: z.enum(FOLLOWUP_PRIORITY_LIST).optional(),
      followUpNotes: z.string().trim().max(2000).optional(),
      dedupeKey: z.string().trim().max(150).optional(),
    })
    .strict(),
};

export const listCallsValidator = {
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    branchId: objectIdSchema.optional(),
    leadId: objectIdSchema.optional(),
    customerId: objectIdSchema.optional(),
    callerId: objectIdSchema.optional(),
    status: z.enum(CALL_STATUS_LIST).optional(),
    outcome: z.enum(CALL_OUTCOME_LIST).optional(),
    isSimulated: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    sortBy: z.enum(['createdAt', 'startedAt', 'durationSeconds']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
  }),
};

export const statusWebhookValidator = {
  params: z.object({
    provider: z
      .string()
      .trim()
      .refine((v) => TELEPHONY_PROVIDER_LIST.includes(v.toUpperCase()), {
        message: `Unsupported telephony provider. Expected one of: ${TELEPHONY_PROVIDER_LIST.join(', ')}`,
      }),
  }),
  body: z
    .object({
      providerCallSid: z.string().trim().min(1).max(150).optional(),
      CallSid: z.string().trim().min(1).max(150).optional(),
      Sid: z.string().trim().min(1).max(150).optional(),
      status: z.string().trim().min(1).max(50).optional(),
      Status: z.string().trim().min(1).max(50).optional(),
      durationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
      Duration: z.coerce.number().int().min(0).max(86400).optional(),
      ConversationDuration: z.coerce.number().int().min(0).max(86400).optional(),
      recordingSid: z.string().trim().max(150).optional(),
      RecordingSid: z.string().trim().max(150).optional(),
      RecordingUrl: z.string().trim().max(2000).optional(),
      simulateRecording: z.boolean().optional(),
      failureReason: z.string().trim().max(500).optional(),
      Reason: z.string().trim().max(500).optional(),
      DateUpdated: z.string().trim().max(100).optional(),
      eventKey: z.string().trim().max(200).optional(),
    })
    .passthrough()
    .refine(
      (body) => Boolean(body.providerCallSid || body.CallSid || body.Sid),
      {
        message: 'providerCallSid, CallSid, or Sid is required',
        path: ['CallSid'],
      }
    )
    .refine((body) => Boolean(body.status || body.Status), {
      message: 'status or Status is required',
      path: ['status'],
    }),
};

export const incomingWebhookValidator = {
  params: z.object({
    provider: z
      .string()
      .trim()
      .refine((v) => TELEPHONY_PROVIDER_LIST.includes(v.toUpperCase()), {
        message: `Unsupported telephony provider. Expected one of: ${TELEPHONY_PROVIDER_LIST.join(', ')}`,
      }),
  }),
  body: z
    .object({
      providerCallSid: z.string().trim().min(1).max(150).optional(),
      CallSid: z.string().trim().min(1).max(150).optional(),
      From: z.string().trim().min(5).max(30).optional(),
      CallFrom: z.string().trim().min(5).max(30).optional(),
      customerNumber: z.string().trim().min(5).max(30).optional(),
      To: z.string().trim().min(5).max(30).optional(),
      CallTo: z.string().trim().min(5).max(30).optional(),
      callerNumber: z.string().trim().min(5).max(30).optional(),
      Direction: z.string().trim().max(30).optional(),
      DialWhomNumber: z.string().trim().max(30).optional(),
      StartTime: z.string().trim().max(80).optional(),
      organizationCode: z.string().trim().min(1).max(50).optional(),
      branchCode: z.string().trim().min(1).max(50).optional(),
    })
    .passthrough()
    .refine((body) => Boolean(body.providerCallSid || body.CallSid), {
      message: 'CallSid or providerCallSid is required',
      path: ['CallSid'],
    })
    .refine((body) => Boolean(body.From || body.CallFrom || body.customerNumber), {
      message: 'From, CallFrom, or customerNumber is required',
      path: ['From'],
    })
    .refine((body) => Boolean(body.To || body.CallTo || body.callerNumber), {
      message: 'To, CallTo, or callerNumber is required',
      path: ['To'],
    })
    .refine((body) => !body.branchCode || Boolean(body.organizationCode), {
      message: 'organizationCode is required when routing by branchCode',
      path: ['organizationCode'],
    }),
};
