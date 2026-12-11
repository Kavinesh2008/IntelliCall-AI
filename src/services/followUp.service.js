import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { CALL_OUTCOME, FOLLOWUP_TRIGGER_OUTCOMES } from '../constants/call.js';
import { FOLLOWUP_PRIORITY, FOLLOWUP_STATUS } from '../constants/followUp.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { LEAD_STATUS } from '../constants/lead.js';
import { ROLES } from '../constants/roles.js';
import { Call } from '../models/Call.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Lead } from '../models/Lead.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { ensureCallAccess } from './call.service.js';
import { changeLeadStatus, ensureLeadAccess } from './lead.service.js';

const USER_PUBLIC_FIELDS = 'employeeId fullName email role';

const ensureFollowUpPermission = (actor) => {
  if (!actor || !actor.role) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Authentication role is required to access follow-ups'
    );
  }
  if (!actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization'
    );
  }
};

const isSelfScopedAgent = (role) =>
  role === ROLES.TELECALLER || role === ROLES.EMPLOYEE;

const ensureFollowUpAccess = (actor, followUp) => {
  ensureFollowUpPermission(actor);
  if (String(followUp.organizationId) !== String(actor.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization follow-up access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (!actor.branchId || String(actor.branchId) !== String(followUp.branchId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch follow-up access is forbidden'
    );
  }

  if (
    isSelfScopedAgent(actor.role) &&
    String(followUp.assignedTo) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: agents can only access their own follow-ups'
    );
  }
};

export const createFollowUp = async ({ actor, payload }) => {
  ensureFollowUpPermission(actor);

  const lead = await Lead.findById(payload.leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  await ensureLeadAccess(actor, lead);

  if (payload.dedupeKey) {
    const existing = await FollowUp.findOne({ dedupeKey: payload.dedupeKey });
    if (existing) {
      return { followUp: existing, duplicate: true };
    }
  }

  if (payload.callId) {
    const call = await Call.findById(payload.callId);
    if (!call) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Referenced call not found');
    }
    if (String(call.organizationId) !== String(lead.organizationId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot link a call from another organization'
      );
    }
    if (call.leadId && String(call.leadId) !== String(lead._id)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Referenced call does not belong to the specified lead'
      );
    }
  }

  let assignedTo = payload.assignedTo || lead.assignedTo || actor._id;
  if (
    actor.role === ROLES.TELECALLER &&
    String(assignedTo) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Telecallers cannot assign follow-ups to other employees'
    );
  }

  if (String(assignedTo) !== String(actor._id)) {
    const assignee = await User.findById(assignedTo);
    if (
      !assignee ||
      String(assignee.organizationId) !== String(lead.organizationId) ||
      String(assignee.branchId) !== String(lead.branchId) ||
      assignee.status !== ACCOUNT_STATUS.ACTIVE
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Follow-up assignee must be an active employee in the same branch'
      );
    }
  }

  const followUp = await FollowUp.create({
    organizationId: lead.organizationId,
    branchId: lead.branchId,
    leadId: lead._id,
    customerId: lead.customerId,
    callId: payload.callId || null,
    assignedTo,
    createdBy: actor._id,
    scheduledAt: payload.scheduledAt,
    priority: payload.priority || FOLLOWUP_PRIORITY.MEDIUM,
    outcome: payload.outcome || null,
    notes: payload.notes || null,
    status: FOLLOWUP_STATUS.PENDING,
    ...(payload.dedupeKey ? { dedupeKey: payload.dedupeKey } : {}),
  });

  await Lead.findByIdAndUpdate(lead._id, {
    $set: { nextFollowUpAt: payload.scheduledAt, updatedBy: actor._id },
    $push: {
      timeline: {
        type: 'FOLLOWUP_SCHEDULED',
        summary: `Follow-up scheduled for ${new Date(payload.scheduledAt).toISOString()}`,
        actorId: actor._id,
        metadata: { followUpId: followUp._id.toString() },
      },
    },
  });

  return { followUp, duplicate: false };
};

export const submitCallOutcome = async ({ actor, callId, payload }) => {
  const call = await Call.findById(callId);
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }
  await ensureCallAccess(actor, call);

  // Prevent duplicate dispositions from repeated provider, WebSocket, or client events
  if (call.outcomeSubmittedAt && call.outcome) {
    if (call.outcome === payload.outcome) {
      const existingFollowUp = payload.dedupeKey
        ? await FollowUp.findOne({
            organizationId: call.organizationId,
            dedupeKey: payload.dedupeKey,
          })
        : null;
      return {
        call,
        followUp: existingFollowUp,
        duplicateFollowUpSkipped: true,
        duplicateDisposition: true,
      };
    }

    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Call disposition has already been recorded as '${call.outcome}'`
    );
  }

  if (
    FOLLOWUP_TRIGGER_OUTCOMES.includes(payload.outcome) &&
    !payload.nextFollowUpAt &&
    call.leadId
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `nextFollowUpAt is required when call outcome is '${payload.outcome}'`
    );
  }

  call.outcome = payload.outcome;
  call.outcomeSubmittedAt = new Date();
  if (payload.notes !== undefined) call.notes = payload.notes;
  if (payload.customerResponseSummary !== undefined) {
    call.customerResponseSummary = payload.customerResponseSummary;
  }
  await call.save();

  const outcomeToLeadStatus = {
    [CALL_OUTCOME.ANSWERED]: LEAD_STATUS.CONTACTED,
    [CALL_OUTCOME.INTERESTED]: LEAD_STATUS.INTERESTED,
    [CALL_OUTCOME.NOT_INTERESTED]: LEAD_STATUS.NOT_INTERESTED,
    [CALL_OUTCOME.CALLBACK_REQUESTED]: LEAD_STATUS.FOLLOW_UP,
    [CALL_OUTCOME.CALL_BACK_REQUESTED]: LEAD_STATUS.FOLLOW_UP,
    [CALL_OUTCOME.FOLLOW_UP_REQUIRED]: LEAD_STATUS.FOLLOW_UP,
    [CALL_OUTCOME.CONVERTED]: LEAD_STATUS.CONVERTED,
  };

  if (call.leadId) {
    const nextLeadStatus = outcomeToLeadStatus[payload.outcome];
    const existingLead = await Lead.findById(call.leadId);
    if (existingLead) {
      if (nextLeadStatus && existingLead.status !== nextLeadStatus) {
        await changeLeadStatus({
          actor,
          leadId: existingLead._id,
          status: nextLeadStatus,
          reason: payload.notes || `Call outcome recorded: ${payload.outcome}`,
          nextFollowUpAt: payload.nextFollowUpAt,
        });
      }

      const leadUpdate = {
        $set: {
          lastContactedAt: new Date(),
          ...(payload.nextFollowUpAt
            ? { nextFollowUpAt: payload.nextFollowUpAt }
            : {}),
        },
        $push: {
          timeline: {
            type: 'CALL_OUTCOME_SUBMITTED',
            summary: `Call outcome recorded: ${payload.outcome}`,
            actorId: actor._id,
            metadata: {
              callId: call._id.toString(),
              outcome: payload.outcome,
            },
          },
        },
      };
      await Lead.findByIdAndUpdate(call.leadId, leadUpdate);
    }
  }

  let followUpResult = null;
  if (
    call.leadId &&
    (payload.nextFollowUpAt ||
      FOLLOWUP_TRIGGER_OUTCOMES.includes(payload.outcome))
  ) {
    const scheduledAt =
      payload.nextFollowUpAt || new Date(Date.now() + 24 * 60 * 60 * 1000);
    const dedupeKey =
      payload.dedupeKey || `call-outcome:${call._id.toString()}:${payload.outcome}`;

    followUpResult = await createFollowUp({
      actor,
      payload: {
        leadId: call.leadId.toString(),
        callId: call._id.toString(),
        scheduledAt,
        priority: payload.followUpPriority || FOLLOWUP_PRIORITY.HIGH,
        outcome: payload.outcome,
        notes: payload.followUpNotes || payload.notes || 'Auto-created from call outcome',
        dedupeKey,
      },
    });
  }

  return {
    call,
    followUp: followUpResult?.followUp || null,
    duplicateFollowUpSkipped: Boolean(followUpResult?.duplicate),
  };
};

export const listFollowUps = async ({ actor, query }) => {
  ensureFollowUpPermission(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId: actor.organizationId };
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
        'Access denied: cross-branch follow-up access is forbidden'
      );
    }
    filter.branchId = actor.branchId;
  }

  if (isSelfScopedAgent(actor.role)) {
    filter.assignedTo = actor._id;
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.leadId) filter.leadId = query.leadId;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.overdueOnly) {
    filter.status = { $in: [FOLLOWUP_STATUS.PENDING, FOLLOWUP_STATUS.RESCHEDULED, FOLLOWUP_STATUS.OVERDUE] };
    filter.scheduledAt = { $lt: new Date() };
  }

  const sortField = query.sortBy || 'scheduledAt';
  const sortDirection = query.sortOrder === 'desc' ? -1 : 1;

  const [followUps, total] = await Promise.all([
    FollowUp.find(filter)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .populate('leadId', 'leadCode title status')
      .populate('customerId', 'customerCode name primaryPhone')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    FollowUp.countDocuments(filter),
  ]);

  return {
    followUps,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const completeFollowUp = async ({ actor, followUpId, payload }) => {
  const followUp = await FollowUp.findById(followUpId);
  if (!followUp) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Follow-up not found');
  }
  ensureFollowUpAccess(actor, followUp);

  if (followUp.status === FOLLOWUP_STATUS.COMPLETED) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Follow-up has already been completed'
    );
  }

  followUp.status = FOLLOWUP_STATUS.COMPLETED;
  followUp.completedAt = new Date();
  if (payload.completionNotes !== undefined) {
    followUp.completionNotes = payload.completionNotes;
  }
  if (payload.outcome !== undefined) followUp.outcome = payload.outcome;
  await followUp.save();

  await Lead.findByIdAndUpdate(followUp.leadId, {
    $push: {
      timeline: {
        type: 'FOLLOWUP_COMPLETED',
        summary: 'Follow-up completed',
        actorId: actor._id,
        metadata: { followUpId: followUp._id.toString() },
      },
    },
  });

  return followUp;
};

export const rescheduleFollowUp = async ({ actor, followUpId, payload }) => {
  const followUp = await FollowUp.findById(followUpId);
  if (!followUp) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Follow-up not found');
  }
  ensureFollowUpAccess(actor, followUp);

  if (followUp.status === FOLLOWUP_STATUS.COMPLETED) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot reschedule a completed follow-up'
    );
  }

  followUp.scheduledAt = payload.scheduledAt;
  followUp.status = FOLLOWUP_STATUS.RESCHEDULED;
  if (payload.notes !== undefined) followUp.notes = payload.notes;
  if (payload.priority !== undefined) followUp.priority = payload.priority;
  await followUp.save();

  await Lead.findByIdAndUpdate(followUp.leadId, {
    $set: { nextFollowUpAt: payload.scheduledAt },
    $push: {
      timeline: {
        type: 'FOLLOWUP_RESCHEDULED',
        summary: `Follow-up rescheduled to ${new Date(payload.scheduledAt).toISOString()}`,
        actorId: actor._id,
        metadata: { followUpId: followUp._id.toString() },
      },
    },
  });

  return followUp;
};

export const escalateFollowUp = async ({ actor, followUpId, payload }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to escalate follow-ups'
    );
  }

  const followUp = await FollowUp.findById(followUpId);
  if (!followUp) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Follow-up not found');
  }
  ensureFollowUpAccess(actor, followUp);

  const supervisor = await User.findById(payload.escalatedTo);
  if (
    !supervisor ||
    String(supervisor.organizationId) !== String(followUp.organizationId) ||
    supervisor.status !== ACCOUNT_STATUS.ACTIVE
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Escalation target must be an active user in the same organization'
    );
  }

  followUp.escalatedTo = supervisor._id;
  followUp.escalatedAt = new Date();
  if (payload.notes) {
    followUp.notes = [followUp.notes, `[Escalated] ${payload.notes}`]
      .filter(Boolean)
      .join(' | ');
  }
  await followUp.save();

  return followUp;
};
