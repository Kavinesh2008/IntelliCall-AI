import crypto from 'node:crypto';
import fs from 'node:fs';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import {
  CALL_CATEGORY,
  CALL_DIRECTION,
  CALL_STATUS,
  CALL_STATUS_RANK,
  RECORDING_STATUS,
  TERMINAL_CALL_STATUSES,
} from '../constants/call.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { LEAD_STATUS } from '../constants/lead.js';
import { NOTIFICATION_TYPES } from '../constants/notification.js';
import { ROLES } from '../constants/roles.js';
import { storageProvider } from '../integrations/storage/StorageProvider.js';
import { getTelephonyProvider } from '../integrations/telephony/TelephonyFactory.js';
import { Branch } from '../models/Branch.model.js';
import { Call } from '../models/Call.model.js';
import { CallRecording } from '../models/CallRecording.model.js';
import { Customer } from '../models/Customer.model.js';
import { Extension, EXTENSION_STATUS } from '../models/Extension.model.js';
import { Lead } from '../models/Lead.model.js';
import { Organization } from '../models/Organization.model.js';
import { TelephonyConfig } from '../models/TelephonyConfig.model.js';
import { User } from '../models/User.model.js';
import { emitToBranch, emitToUser } from '../realtime/socketServer.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { normalizePhone } from '../utils/phone.js';
import { ensureLeadAccess } from './lead.service.js';
import { createNotification } from './notification.service.js';

const USER_PUBLIC_FIELDS = 'employeeId fullName email phone role';

const generateCallCode = () =>
  `CALL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access calls'
    );
  }
  return actor.organizationId;
};

const extractId = (val) =>
  val && val._id ? String(val._id) : val ? String(val) : null;

export const ensureCallAccess = async (actor, call) => {
  if (!actor || !actor.role) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Authentication role is required to access call records'
    );
  }
  const orgId = ensureActorOrg(actor);
  if (extractId(call.organizationId) !== extractId(orgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization call access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (!actor.branchId || extractId(actor.branchId) !== extractId(call.branchId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch call access is forbidden'
    );
  }

  const isParticipant =
    extractId(call.callerId) === extractId(actor._id) ||
    extractId(call.calleeUserId) === extractId(actor._id);

  if (
    (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) &&
    !isParticipant
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: agents can only access their own calls'
    );
  }

  if (actor.role === ROLES.TEAM_LEADER && actor.teamId && call.callerId) {
    const caller = await User.findById(extractId(call.callerId)).select('teamId');
    if (!caller || extractId(caller.teamId) !== extractId(actor.teamId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: team leaders can only access calls from their own team'
      );
    }
  }
};

const ensureCanInitiateCall = (actor) => {
  if (!actor || !actor.role) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Authentication role is required to initiate calls'
    );
  }
  if (actor.status && actor.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Your employee account is inactive and cannot initiate calls'
    );
  }
  if (
    actor.role === ROLES.SUPER_ADMIN ||
    actor.role === ROLES.BRANCH_ADMIN ||
    actor.role === ROLES.BRANCH_MANAGER ||
    actor.role === ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `${actor.role.replace('_', ' ')} has call monitoring access only and cannot initiate personal calls`
    );
  }
  if (actor.role === ROLES.EMPLOYEE && !actor.canMakeCalls) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Calling permission is not enabled for this employee account'
    );
  }
};

export const initiateCall = async ({ actor, payload }) => {
  ensureCanInitiateCall(actor);

  let lead = null;
  let customer = null;
  let organizationId = ensureActorOrg(actor);
  let branchId = actor.branchId || payload.branchId || null;

  if (payload.leadId) {
    lead = await Lead.findById(payload.leadId);
    if (!lead) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
    }
    await ensureLeadAccess(actor, lead);
    organizationId = lead.organizationId;
    branchId = lead.branchId;
    customer = await Customer.findById(lead.customerId);
    if (!customer) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Associated customer not found');
    }
  } else if (payload.customerNumber) {
    if (!branchId) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'branchId is required for manual outbound dialing'
      );
    }
    const normalizedTarget = normalizePhone(payload.customerNumber);
    if (normalizedTarget) {
      customer = await Customer.findOne({
        organizationId,
        branchId,
        normalizedPhone: normalizedTarget,
      });
    }
  }

  const [organization, branch] = await Promise.all([
    Organization.findById(organizationId),
    Branch.findById(branchId),
  ]);

  if (!branch || String(branch.organizationId) !== String(organizationId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Authorized branch not found');
  }

  if (customer?.preferences?.doNotDisturb) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot initiate call: customer has Do Not Disturb enabled'
    );
  }

  const telephonyConfig = await TelephonyConfig.findOne({
    organizationId,
  }).select('+asterisk.ariPassword');

  const callerNumber =
    payload.callerNumber ||
    telephonyConfig?.centralOutboundNumber?.number ||
    actor.phone ||
    branch?.phone;
  if (!callerNumber) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Caller phone number or central outbound number is required to initiate a call'
    );
  }

  const rawTargetNumber = customer?.primaryPhone || payload.customerNumber;
  let normalizedE164 = normalizePhone(rawTargetNumber);
  if (normalizedE164 && /^[6-9]\d{9}$/.test(normalizedE164)) {
    normalizedE164 = `+91${normalizedE164}`;
  }
  if (!normalizedE164 || !/^\+[1-9]\d{6,14}$/.test(normalizedE164)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Invalid destination phone number. Provide a valid E.164 or 10-digit number.'
    );
  }
  const targetCustomerNumber = normalizedE164;

  // Recording enabled only when org & branch permit it and disclosure/consent is recorded
  const policyPermitsRecording = Boolean(
    organization?.settings?.callRecordingEnabled &&
      branch?.settings?.callRecordingEnabled
  );
  const recordingEnabled = Boolean(
    policyPermitsRecording &&
      payload.enableRecording !== false &&
      payload.recordingConsent === true
  );

  const selectedProviderName =
    payload.provider || telephonyConfig?.activeProvider || env.telephonyProvider;
  const provider = getTelephonyProvider(selectedProviderName);

  if (!provider.isSimulated && provider.name === 'ASTERISK' && !actor.extensionNumber) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Extension not assigned. Contact your administrator before placing Asterisk calls.'
    );
  }

  const correlationId = crypto.randomUUID();
  const call = await Call.create({
    callCode: generateCallCode(),
    organizationId,
    branchId: branch._id,
    leadId: lead?._id || null,
    customerId: customer?._id || null,
    callerId: actor._id,
    callerExtension: actor.extensionNumber || null,
    direction: CALL_DIRECTION.OUTBOUND,
    callCategory: provider.isSimulated
      ? CALL_CATEGORY.MOCK
      : CALL_CATEGORY.PSTN_EXTERNAL,
    provider: provider.name,
    isSimulated: provider.isSimulated,
    callerNumber,
    customerNumber: targetCustomerNumber,
    status: CALL_STATUS.INITIATED,
    recordingEnabled,
    notes: payload.notes || null,
    createdBy: actor._id,
  });

  console.info('[CALL_TRACE]', {
    correlationId,
    callId: call._id.toString(),
    callCode: call.callCode,
    provider: provider.name,
    isSimulated: provider.isSimulated,
    branchId: branch._id.toString(),
  });

  let statusCallbackUrl = null;
  if (env.backendPublicUrl && !provider.isSimulated) {
    const base = env.backendPublicUrl.replace(/\/$/, '');
    const providerSlug = provider.name.toLowerCase();
    const secretParam =
      provider.name === 'EXOTEL' && env.exotel.webhookSecret
        ? `?secret=${encodeURIComponent(env.exotel.webhookSecret)}`
        : '';
    statusCallbackUrl = `${base}/api/v1/telephony/webhooks/${providerSlug}/status${secretParam}`;
  }

  try {
    const providerResult = await provider.initiateCall({
      callerNumber,
      customerNumber: targetCustomerNumber,
      callerExtension: actor.extensionNumber || null,
      statusCallbackUrl,
      record: recordingEnabled,
      asteriskConfig: telephonyConfig?.asterisk,
    });

    call.providerCallSid = providerResult.providerCallSid;
    call.status = providerResult.status;
    call.webhookEvents.push({
      eventKey: `init:${providerResult.providerCallSid}`,
      status: providerResult.status,
    });
    await call.save();

    if (recordingEnabled) {
      const retentionDays =
        organization?.settings?.recordingRetentionDays ||
        env.storage.recordingRetentionDays;
      const recording = await CallRecording.create({
        organizationId,
        branchId: branch._id,
        callId: call._id,
        provider: provider.name,
        isSimulated: provider.isSimulated,
        storageProvider: env.storage.provider,
        storageRef: storageProvider.buildRecordingReference({
          organizationId,
          callId: call._id,
          providerRecordingSid: null,
        }),
        status: RECORDING_STATUS.PENDING,
        consentRecorded: true,
        retentionExpiresAt: new Date(
          Date.now() + retentionDays * 24 * 60 * 60 * 1000
        ),
      });
      call.recordingId = recording._id;
      await call.save();
    }

    if (lead) {
      await Lead.findByIdAndUpdate(lead._id, {
        $set: { lastContactedAt: new Date(), updatedBy: actor._id },
        $push: {
          timeline: {
            type: 'CALL_INITIATED',
            summary: `${provider.isSimulated ? '[SIMULATED] ' : ''}Outbound call ${call.callCode} initiated`,
            actorId: actor._id,
            metadata: {
              callId: call._id.toString(),
              provider: provider.name,
              isSimulated: provider.isSimulated,
            },
          },
        },
      });
    }

    return Call.findById(call._id)
      .populate('callerId', USER_PUBLIC_FIELDS)
      .populate('customerId', 'customerCode name primaryPhone email')
      .populate('leadId', 'leadCode title status');
  } catch (error) {
    call.status = CALL_STATUS.FAILED;
    call.endedAt = new Date();
    call.failureReason = error.message;
    await call.save();

  if (call.callerId) {
    emitToUser(call.callerId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
  if (call.calleeUserId) {
    emitToUser(call.calleeUserId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
    throw error;
  }
};

export const applyCallStatusUpdate = async ({
  call,
  status,
  durationSeconds = 0,
  recordingSid = null,
  recordingSourceRef = null,
  recordingStatus = null,
  failureReason = null,
  eventKey,
}) => {
  // Idempotency guard: ignore duplicate eventKey
  if (
    eventKey &&
    call.webhookEvents.some((evt) => evt.eventKey === eventKey)
  ) {
    return { call, duplicate: true, ignoredOutOfOrder: false };
  }

  // Out-of-order guard: do not allow regression from terminal/higher state
  const currentRank = CALL_STATUS_RANK[call.status] || 0;
  const nextRank = CALL_STATUS_RANK[status] || 0;
  const isOutOfOrder = nextRank < currentRank;

  if (eventKey) {
    call.webhookEvents.push({ eventKey, status });
  }

  if (isOutOfOrder) {
    await call.save();

  if (call.callerId) {
    emitToUser(call.callerId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
  if (call.calleeUserId) {
    emitToUser(call.calleeUserId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
    return { call, duplicate: false, ignoredOutOfOrder: true };
  }

  call.status = status;
  if (status === CALL_STATUS.ANSWERED && !call.answeredAt) {
    call.answeredAt = new Date();
  }
  if (TERMINAL_CALL_STATUSES.includes(status)) {
    call.endedAt = call.endedAt || new Date();
    if (durationSeconds > 0) {
      call.durationSeconds = durationSeconds;
    }
    if (failureReason) {
      call.failureReason = failureReason;
    }
  }

  await call.save();

  if (call.callerId) {
    emitToUser(call.callerId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
  if (call.calleeUserId) {
    emitToUser(call.calleeUserId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }

  if (recordingSid || recordingStatus) {
    const existingRec = await CallRecording.findOne({ callId: call._id });
    if (existingRec) {
      if (recordingSid) existingRec.providerRecordingSid = recordingSid;
      if (recordingStatus) existingRec.status = recordingStatus;
      if (durationSeconds > 0) existingRec.durationSeconds = durationSeconds;
      existingRec.storageRef = storageProvider.buildRecordingReference({
        organizationId: call.organizationId,
        callId: call._id,
        providerRecordingSid: recordingSid,
        sourceRef: recordingSourceRef,
      });
      await existingRec.save();
    } else if (call.recordingEnabled || call.isSimulated) {
      const rec = await CallRecording.create({
        organizationId: call.organizationId,
        branchId: call.branchId,
        callId: call._id,
        provider: call.provider,
        isSimulated: call.isSimulated,
        providerRecordingSid: recordingSid,
        storageProvider: env.storage.provider,
        storageRef: storageProvider.buildRecordingReference({
          organizationId: call.organizationId,
          callId: call._id,
          providerRecordingSid: recordingSid,
          sourceRef: recordingSourceRef,
        }),
        durationSeconds,
        status: recordingStatus || RECORDING_STATUS.AVAILABLE,
        consentRecorded: call.recordingEnabled,
        retentionExpiresAt: new Date(
          Date.now() +
            env.storage.recordingRetentionDays * 24 * 60 * 60 * 1000
        ),
      });
      call.recordingId = rec._id;
      await call.save();

  if (call.callerId) {
    emitToUser(call.callerId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
  if (call.calleeUserId) {
    emitToUser(call.calleeUserId, 'call:status', {
      callId: call._id.toString(),
      callCode: call.callCode,
      status: call.status,
      durationSeconds: call.durationSeconds,
      isSimulated: call.isSimulated,
    });
  }
    }
  }

  if (call.leadId && status === CALL_STATUS.COMPLETED) {
    await Lead.findByIdAndUpdate(call.leadId, {
      $set: { lastContactedAt: new Date() },
      $inc: {},
      $push: {
        timeline: {
          type: 'CALL_COMPLETED',
          summary: `${call.isSimulated ? '[SIMULATED] ' : ''}Call ${call.callCode} completed (${call.durationSeconds}s)`,
          actorId: call.callerId || call.createdBy,
          metadata: { callId: call._id.toString(), durationSeconds: call.durationSeconds },
        },
      },
    });
    await Lead.updateOne(
      { _id: call.leadId, status: { $in: [LEAD_STATUS.NEW, LEAD_STATUS.ASSIGNED] } },
      { $set: { status: LEAD_STATUS.CONTACTED } }
    );
  }

  return { call, duplicate: false, ignoredOutOfOrder: false };
};

export const simulateMockCallStatus = async ({ actor, callId, payload }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call not found');
  }
  await ensureCallAccess(actor, call);

  if (!call.isSimulated) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Status simulation is only allowed for simulated MOCK calls'
    );
  }

  const mockProvider = getTelephonyProvider('MOCK');
  const processed = mockProvider.processCallStatus({
    providerCallSid: call.providerCallSid,
    ...payload,
  });

  const result = await applyCallStatusUpdate({
    call,
    status: processed.status,
    durationSeconds: processed.durationSeconds,
    recordingSid: processed.recordingSid,
    recordingStatus: processed.recordingStatus,
    failureReason: processed.failureReason,
    eventKey: processed.eventKey,
  });

  return result;
};

export const handleProviderWebhook = async ({ providerName, req, payload }) => {
  const provider = getTelephonyProvider(providerName);
  if (
    provider.isSimulated &&
    (process.env.NODE_ENV === 'production' || env.isProduction)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Simulated mock telephony webhooks are disabled in production'
    );
  }
  if (!provider.verifyWebhookSignature(req)) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Invalid telephony webhook signature or secret'
    );
  }

  const parsed = provider.processCallStatus(payload);
  const call = await Call.findOne({ providerCallSid: parsed.providerCallSid });
  if (!call) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      `No call found for providerCallSid '${parsed.providerCallSid}'`
    );
  }

  return applyCallStatusUpdate({
    call,
    status: parsed.status,
    durationSeconds: parsed.durationSeconds,
    recordingSid: parsed.recordingSid,
    recordingSourceRef: parsed.recordingSourceRef,
    recordingStatus: parsed.recordingStatus,
    failureReason: parsed.failureReason,
    eventKey: parsed.eventKey,
  });
};

export const handleIncomingCallWebhook = async ({
  providerName,
  req,
  payload,
}) => {
  const provider = getTelephonyProvider(providerName);
  if (
    provider.isSimulated &&
    (process.env.NODE_ENV === 'production' || env.isProduction)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Simulated mock telephony webhooks are disabled in production'
    );
  }
  if (!provider.verifyWebhookSignature(req)) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Invalid telephony webhook signature or secret'
    );
  }

  const providerCallSid = payload.CallSid || payload.providerCallSid;
  if (!providerCallSid) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Incoming call webhook missing CallSid'
    );
  }

  const existing = await Call.findOne({ providerCallSid });
  if (existing) {
    return { call: existing, duplicate: true };
  }

  const rawFrom = payload.From || payload.CallFrom || payload.customerNumber;
  const rawTo = payload.To || payload.CallTo || payload.callerNumber;
  if (!rawFrom || !rawTo) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Incoming call webhook requires From and To phone numbers'
    );
  }

  // Route incoming call without cross-tenant branchCode collision:
  // explicit branchCode requires organizationCode; otherwise require unique branch phone match
  let branch = null;
  if (payload.branchCode) {
    if (!payload.organizationCode) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'organizationCode is required when routing incoming calls by branchCode'
      );
    }
    const organization = await Organization.findOne({
      code: String(payload.organizationCode).trim().toUpperCase(),
    });
    if (!organization) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Unable to route incoming call: matching organization not found'
      );
    }
    branch = await Branch.findOne({
      organizationId: organization._id,
      code: String(payload.branchCode).trim().toUpperCase(),
    });
    if (!branch) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Unable to route incoming call: matching branch not found in organization'
      );
    }
  } else {
    const matchedBranches = await Branch.find({ phone: rawTo }).limit(2);
    if (matchedBranches.length > 1) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Ambiguous incoming call destination: multiple branches share this phone number; specify organizationCode and branchCode'
      );
    }
    branch = matchedBranches[0] || null;
    if (!branch) {
      const normalizedToDigits = normalizePhone(rawTo)?.replace(/\D/g, '').slice(-10) || '';
      const configMatch = await TelephonyConfig.findOne({
        $or: [
          { 'centralInboundNumber.number': rawTo, 'centralInboundNumber.isActive': true },
          ...(normalizedToDigits
            ? [{ 'centralInboundNumber.number': new RegExp(`${normalizedToDigits}$`), 'centralInboundNumber.isActive': true }]
            : []),
        ],
      });
      if (configMatch?.centralInboundNumber?.defaultBranchId) {
        branch = await Branch.findById(configMatch.centralInboundNumber.defaultBranchId);
      } else if (configMatch) {
        branch = await Branch.findOne({
          organizationId: configMatch.organizationId,
          status: 'ACTIVE',
        });
      }
      if (!branch && normalizedToDigits) {
        const allActiveBranches = await Branch.find({ status: 'ACTIVE' }).limit(50);
        const digitMatches = allActiveBranches.filter(
          (b) => (normalizePhone(b.phone || '')?.replace(/\D/g, '').slice(-10) || '') === normalizedToDigits
        );
        if (digitMatches.length === 1) {
          branch = digitMatches[0];
        }
      }
    }
    if (!branch) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        'Unable to route incoming call: matching branch not found'
      );
    }
  }

  const normalizedFrom = normalizePhone(rawFrom);
  const customer = normalizedFrom
    ? await Customer.findOne({
        organizationId: branch.organizationId,
        normalizedPhone: normalizedFrom,
      })
    : null;

  const matchedLead = customer
    ? await Lead.findOne({
        organizationId: branch.organizationId,
        customerId: customer._id,
      }).sort({ updatedAt: -1 })
    : null;

  const call = await Call.create({
    callCode: generateCallCode(),
    organizationId: branch.organizationId,
    branchId: branch._id,
    leadId: matchedLead?._id || null,
    customerId: customer?._id || null,
    callerId: matchedLead?.assignedTo || customer?.assignedTo || branch.managerId || null,
    direction: CALL_DIRECTION.INBOUND,
    callCategory: provider.isSimulated
      ? CALL_CATEGORY.MOCK
      : CALL_CATEGORY.PSTN_EXTERNAL,
    provider: provider.name,
    isSimulated: provider.isSimulated,
    providerCallSid,
    callerNumber: rawTo,
    customerNumber: rawFrom,
    status: CALL_STATUS.RINGING,
    webhookEvents: [
      { eventKey: `inbound:${providerCallSid}`, status: CALL_STATUS.RINGING },
    ],
  });

  const incomingPayload = {
    callId: call._id.toString(),
    callCode: call.callCode,
    providerCallSid: call.providerCallSid || null,
    direction: CALL_DIRECTION.INBOUND,
    status: call.status,
    callCategory: call.callCategory,
    customerNumber: rawFrom,
    customerId: customer?._id?.toString() || null,
    customerName: customer?.name || 'Unknown Caller',
    leadId: matchedLead?._id?.toString() || null,
    leadCode: matchedLead?.leadCode || null,
    leadTitle: matchedLead?.title || null,
    leadStatus: matchedLead?.status || null,
    createdAt: call.createdAt,
    isSimulated: call.isSimulated,
  };

  const routedRecipientId =
    matchedLead?.assignedTo || customer?.assignedTo || branch.managerId || branch.adminId;
  if (routedRecipientId) {
    emitToUser(routedRecipientId, 'call:incoming', incomingPayload);
    await createNotification({
      organizationId: branch.organizationId,
      branchId: branch._id,
      recipientId: routedRecipientId,
      type: NOTIFICATION_TYPES.INCOMING_CALL,
      title: `Incoming call from ${customer?.name || rawFrom}`,
      message: `Inbound call ${call.callCode} routed to ${branch.name}`,
      entityType: 'Call',
      entityId: call._id,
      dedupeKey: `incoming-call:${call._id.toString()}`,
    });
  } else {
    emitToBranch(branch._id, 'call:incoming', incomingPayload);
  }

  return { call, duplicate: false };
};

export const listCalls = async ({ actor, query }) => {
  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId };
  if (actor.role === ROLES.SUPER_ADMIN) {
    if (query.branchId) filter.branchId = query.branchId;
  } else {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an authorized branch'
      );
    }
    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch call access is forbidden'
      );
    }
    filter.branchId = actor.branchId;
  }

  if (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) {
    filter.$or = [{ callerId: actor._id }, { calleeUserId: actor._id }];
  } else if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
    const teamMemberIds = await User.find({
      organizationId,
      teamId: actor.teamId,
    }).distinct('_id');

    if (query.callerId) {
      const isTeamMember = teamMemberIds.some(
        (memberId) => String(memberId) === String(query.callerId)
      );
      if (!isTeamMember) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: team leaders can only list calls from their own team'
        );
      }
      filter.callerId = query.callerId;
    } else {
      filter.$or = [{ callerId: { $in: teamMemberIds } }, { callerId: null }];
    }
  } else if (query.callerId) {
    filter.callerId = query.callerId;
  }

  if (query.leadId) filter.leadId = query.leadId;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.status) filter.status = query.status;
  if (query.outcome) filter.outcome = query.outcome;
  if (query.isSimulated !== undefined) filter.isSimulated = query.isSimulated;

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [calls, total] = await Promise.all([
    Call.find(filter)
      .populate('callerId', USER_PUBLIC_FIELDS)
      .populate('customerId', 'customerCode name primaryPhone')
      .populate('leadId', 'leadCode title status')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Call.countDocuments(filter),
  ]);

  return {
    calls,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getCallById = async ({ actor, callId }) => {
  const call = await Call.findById(callId)
    .populate('callerId', USER_PUBLIC_FIELDS)
    .populate('customerId', 'customerCode name primaryPhone email')
    .populate('leadId', 'leadCode title status')
    .populate('recordingId');

  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);
  return call;
};

export const syncCallStatusFromProvider = async ({ actor, callId }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (!call.providerCallSid) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Call does not have a providerCallSid to synchronize'
    );
  }

  const provider = getTelephonyProvider(call.provider);
  const details = await provider.getCallDetails(call.providerCallSid);

  return applyCallStatusUpdate({
    call,
    status: details.status,
    durationSeconds: details.durationSeconds || 0,
    recordingSourceRef: details.recordingUrl || null,
    recordingStatus: details.recordingUrl ? RECORDING_STATUS.AVAILABLE : null,
    eventKey: `sync:${call.providerCallSid}:${details.status}`,
  });
};

export const getAuthorizedRecordingAccess = async ({ actor, callId }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) {
    const org = await Organization.findById(call.organizationId).select('settings');
    if (!org?.settings?.allowAgentRecordingPlayback) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Recording playback is restricted to authorized supervisors by organization policy'
      );
    }
  } else if (actor.role === ROLES.TEAM_LEADER) {
    const org = await Organization.findById(call.organizationId).select('settings');
    if (org?.settings?.allowTeamLeaderRecordingAccess === false) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Team leader recording access is disabled by organization policy'
      );
    }
  }

  const recording = await CallRecording.findOne({ callId: call._id });
  if (!recording) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'No recording metadata exists for this call'
    );
  }

  if (
    recording.status === RECORDING_STATUS.DELETED ||
    recording.status === RECORDING_STATUS.EXPIRED
  ) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      `Recording is no longer available (${recording.status})`
    );
  }

  const accessGrant = storageProvider.generateShortLivedAccessToken({
    recordingId: recording._id.toString(),
    actorId: actor._id.toString(),
    ttlSeconds: 300,
  });

  return {
    recording,
    accessToken: accessGrant.token,
    streamPath: `/api/v1/calls/recordings/stream/${accessGrant.token}`,
    expiresAt: accessGrant.expiresAt,
  };
};

export const resolveRecordingStreamFile = async ({ token }) => {
  const verified = storageProvider.verifyShortLivedAccessToken(token);
  if (!verified) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Recording playback token is invalid or expired'
    );
  }

  const [recording, actor] = await Promise.all([
    CallRecording.findById(verified.recordingId),
    User.findById(verified.actorId).select('status organizationId role branchId'),
  ]);

  if (!recording) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Recording metadata not found');
  }
  if (!actor || actor.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'User account is not active');
  }

  const localPath = storageProvider.resolveLocalFilePath(recording.storageRef);
  if (!localPath || !fs.existsSync(localPath)) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Audio file is stored externally or in reference/simulated mode and is not streamed from local disk'
    );
  }

  return { recording, filePath: localPath };
};

export const initiateInternalCall = async ({ actor, payload }) => {
  ensureCanInitiateCall(actor);
  const organizationId = ensureActorOrg(actor);
  const { targetExtension, targetUserId, notes = null, webrtcOffer = null } = payload;

  const targetExtensionFilter = {
    organizationId,
    status: EXTENSION_STATUS.ACTIVE,
  };
  if (targetExtension) {
    targetExtensionFilter.extensionNumber = String(targetExtension).trim();
  } else if (targetUserId) {
    targetExtensionFilter.userId = targetUserId;
  } else {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Either targetExtension or targetUserId is required for internal extension calling'
    );
  }

  const calleeExtensionDoc = await Extension.findOne(targetExtensionFilter).populate(
    'userId',
    'employeeId fullName email role status branchId'
  );
  if (!calleeExtensionDoc || !calleeExtensionDoc.userId) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Target active employee extension not found in your organization'
    );
  }

  if (String(calleeExtensionDoc.userId._id) === String(actor._id)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot place an internal extension call to your own extension'
    );
  }

  const callerExt = actor.extensionNumber || '0000';
  const telephonyConfig = await TelephonyConfig.findOne({ organizationId }).select(
    'activeProvider asterisk.wssUrl'
  );
  const isAsteriskWss = Boolean(telephonyConfig?.asterisk?.wssUrl);

  const call = await Call.create({
    callCode: generateCallCode(),
    organizationId,
    branchId: actor.branchId || calleeExtensionDoc.branchId,
    callerId: actor._id,
    calleeUserId: calleeExtensionDoc.userId._id,
    callerExtension: callerExt,
    calleeExtension: calleeExtensionDoc.extensionNumber,
    direction: CALL_DIRECTION.INTERNAL,
    callCategory: CALL_CATEGORY.INTERNAL_WEBRTC,
    provider: isAsteriskWss ? 'ASTERISK' : 'MOCK',
    isSimulated: !isAsteriskWss,
    providerCallSid: `webrtc_${crypto.randomUUID()}`,
    callerNumber: callerExt,
    customerNumber: calleeExtensionDoc.extensionNumber,
    status: CALL_STATUS.RINGING,
    notes,
    createdBy: actor._id,
    webhookEvents: [{ eventKey: `internal-init:${Date.now()}`, status: CALL_STATUS.RINGING }],
  });

  emitToUser(calleeExtensionDoc.userId._id, 'call:incoming', {
    callId: call._id.toString(),
    callCode: call.callCode,
    callCategory: CALL_CATEGORY.INTERNAL_WEBRTC,
    fromUserId: actor._id.toString(),
    fromName: actor.fullName,
    fromExtension: callerExt,
    toExtension: calleeExtensionDoc.extensionNumber,
    webrtcOffer,
    isSimulated: call.isSimulated,
  });

  await createNotification({
    organizationId,
    branchId: calleeExtensionDoc.branchId,
    recipientId: calleeExtensionDoc.userId._id,
    type: NOTIFICATION_TYPES.INCOMING_CALL,
    title: `Incoming internal call from ${actor.fullName} (Ext ${callerExt})`,
    message: `Extension ${callerExt} is calling your extension ${calleeExtensionDoc.extensionNumber}`,
    entityType: 'Call',
    entityId: call._id,
    dedupeKey: `internal-ring:${call._id.toString()}`,
  });

  return Call.findById(call._id)
    .populate('callerId', USER_PUBLIC_FIELDS)
    .populate('calleeUserId', USER_PUBLIC_FIELDS);
};

export const updateInternalCallStatus = async ({ actor, callId, payload }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (call.callCategory !== CALL_CATEGORY.INTERNAL_WEBRTC) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Internal status endpoint only applies to INTERNAL_WEBRTC calls'
    );
  }

  return applyCallStatusUpdate({
    call,
    status: payload.status,
    durationSeconds: payload.durationSeconds || 0,
    failureReason: payload.failureReason || null,
    eventKey: `internal:${call._id.toString()}:${payload.status}:${Date.now()}`,
  });
};

export const hangupCall = async ({ actor, callId }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (TERMINAL_CALL_STATUSES.includes(call.status)) {
    return call;
  }

  if (!call.isSimulated && call.provider === 'ASTERISK' && call.providerCallSid) {
    const telephonyConfig = await TelephonyConfig.findOne({
      organizationId: call.organizationId,
    }).select('+asterisk.ariPassword');
    const provider = getTelephonyProvider('ASTERISK');
    await provider.hangupCall(call.providerCallSid, telephonyConfig?.asterisk);
  }

  const elapsedSeconds = call.startedAt
    ? Math.max(1, Math.round((Date.now() - new Date(call.startedAt).getTime()) / 1000))
    : 1;

  const result = await applyCallStatusUpdate({
    call,
    status: CALL_STATUS.COMPLETED,
    durationSeconds: elapsedSeconds,
    eventKey: `hangup:${call._id.toString()}:${Date.now()}`,
  });
  return result.call;
};

export const toggleHoldCall = async ({ actor, callId, hold = true }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  if (TERMINAL_CALL_STATUSES.includes(call.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cannot hold or resume a completed call');
  }

  if (!call.isSimulated && call.provider === 'ASTERISK' && call.providerCallSid) {
    const telephonyConfig = await TelephonyConfig.findOne({
      organizationId: call.organizationId,
    }).select('+asterisk.ariPassword');
    const provider = getTelephonyProvider('ASTERISK');
    await provider.holdCall(call.providerCallSid, hold, telephonyConfig?.asterisk);
  }

  const nextStatus = hold ? CALL_STATUS.ON_HOLD : CALL_STATUS.CONNECTED;
  const result = await applyCallStatusUpdate({
    call,
    status: nextStatus,
    eventKey: `hold:${call._id.toString()}:${nextStatus}:${Date.now()}`,
  });
  return result.call;
};
