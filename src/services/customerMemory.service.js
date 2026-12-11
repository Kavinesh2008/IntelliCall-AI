import { ANALYSIS_STATUS } from '../constants/conversation.js';
import { FOLLOWUP_STATUS } from '../constants/followUp.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { Call } from '../models/Call.model.js';
import { CallAnalysis } from '../models/CallAnalysis.model.js';
import { Customer } from '../models/Customer.model.js';
import { CustomerMemory } from '../models/CustomerMemory.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { ApiError } from '../utils/ApiError.js';

const ensureCustomerMemoryAccess = (actor, customer) => {
  if (!actor || !actor.role) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Authentication role is required to access customer memory'
    );
  }
  if (String(customer.organizationId) !== String(actor.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization customer memory access is forbidden'
    );
  }
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    (!actor.branchId || String(actor.branchId) !== String(customer.branchId))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch customer memory access is forbidden'
    );
  }
  if (
    (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) &&
    (!customer.assignedTo || String(customer.assignedTo) !== String(actor._id))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: agents can only view memory for assigned customers'
    );
  }
};

/**
 * Rebuilds CustomerMemory strictly from recorded, traceable interactions.
 * Never invents customer facts.
 */
export const syncCustomerMemory = async ({ customerId }) => {
  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  const [calls, analyses, pendingFollowUps] = await Promise.all([
    Call.find({
      organizationId: customer.organizationId,
      customerId: customer._id,
    })
      .sort({ createdAt: -1 })
      .limit(20),
    CallAnalysis.find({
      organizationId: customer.organizationId,
      customerId: customer._id,
      status: ANALYSIS_STATUS.COMPLETED,
    })
      .sort({ createdAt: -1 })
      .limit(15),
    FollowUp.find({
      organizationId: customer.organizationId,
      customerId: customer._id,
      status: {
        $in: [
          FOLLOWUP_STATUS.PENDING,
          FOLLOWUP_STATUS.RESCHEDULED,
          FOLLOWUP_STATUS.OVERDUE,
        ],
      },
    })
      .sort({ scheduledAt: 1 })
      .limit(15),
  ]);

  const recentSummaries = analyses
    .filter((a) => Boolean(a.summary))
    .map((a) => ({
      callId: a.callId,
      analysisId: a._id,
      summary: a.summary,
      sentiment: a.sentiment || null,
      occurredAt: a.completedAt || a.createdAt,
    }));

  const requirements = [];
  const objections = [];
  const commitments = [];

  for (const a of analyses) {
    for (const reqText of a.requirements || []) {
      requirements.push({
        text: reqText,
        sourceType: 'CALL_ANALYSIS',
        sourceId: a._id,
        recordedAt: a.completedAt || a.createdAt,
      });
    }
    for (const objText of a.objections || []) {
      objections.push({
        text: objText,
        sourceType: 'CALL_ANALYSIS',
        sourceId: a._id,
        recordedAt: a.completedAt || a.createdAt,
      });
    }
    for (const actText of a.promisedActions || []) {
      commitments.push({
        text: actText,
        sourceType: 'CALL_ANALYSIS',
        sourceId: a._id,
        recordedAt: a.completedAt || a.createdAt,
      });
    }
  }

  const preferences = [];
  if (customer.preferences?.preferredLanguage) {
    preferences.push({
      text: `Preferred language: ${customer.preferences.preferredLanguage}`,
      sourceType: 'CUSTOMER_NOTE',
      sourceId: customer._id,
      recordedAt: customer.updatedAt,
    });
  }
  if (customer.preferences?.preferredCallTime) {
    preferences.push({
      text: `Preferred call time: ${customer.preferences.preferredCallTime}`,
      sourceType: 'CUSTOMER_NOTE',
      sourceId: customer._id,
      recordedAt: customer.updatedAt,
    });
  }

  const previousOutcomes = calls
    .filter((c) => Boolean(c.outcome))
    .map((c) => ({
      callId: c._id,
      outcome: c.outcome,
      notes: c.notes || c.customerResponseSummary || null,
      occurredAt: c.outcomeSubmittedAt || c.endedAt || c.createdAt,
    }));

  const pendingActions = pendingFollowUps.map((f) => ({
    followUpId: f._id,
    scheduledAt: f.scheduledAt,
    priority: f.priority,
    notes: f.notes || null,
  }));

  const lastInteractionAt =
    calls[0]?.createdAt || customer.updatedAt || customer.createdAt;

  const memory = await CustomerMemory.findOneAndUpdate(
    { customerId: customer._id },
    {
      $set: {
        organizationId: customer.organizationId,
        branchId: customer.branchId,
        lastInteractionAt,
        recentSummaries,
        requirements,
        preferences,
        objections,
        commitments,
        previousOutcomes,
        pendingActions,
        lastSyncedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  return { customer, memory };
};

export const getPreCallBrief = async ({ actor, customerId }) => {
  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }
  ensureCustomerMemoryAccess(actor, customer);

  const { memory } = await syncCustomerMemory({ customerId: customer._id });

  return {
    customer: {
      id: customer._id.toString(),
      customerCode: customer.customerCode,
      name: customer.name,
      primaryPhone: customer.primaryPhone,
      company: customer.company,
      status: customer.status,
      preferences: customer.preferences,
      importantNotes: [...(customer.notes || [])].reverse().slice(0, 10),
    },
    memory,
  };
};

export const correctCustomerMemory = async ({ actor, customerId, payload }) => {
  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }
  ensureCustomerMemoryAccess(actor, customer);

  let memory = await CustomerMemory.findOne({ customerId: customer._id });
  if (!memory) {
    ({ memory } = await syncCustomerMemory({ customerId: customer._id }));
  }

  memory.corrections.push({
    field: payload.field,
    previousValue: payload.previousValue || null,
    correctedValue: payload.correctedValue,
    reason: payload.reason || null,
    correctedBy: actor._id,
  });

  if (payload.field === 'preferences' && payload.correctedValue) {
    memory.preferences.push({
      text: payload.correctedValue,
      sourceType: 'MANUAL_CORRECTION',
      sourceId: actor._id,
    });
  } else if (payload.field === 'requirements' && payload.correctedValue) {
    memory.requirements.push({
      text: payload.correctedValue,
      sourceType: 'MANUAL_CORRECTION',
      sourceId: actor._id,
    });
  } else if (payload.field === 'objections' && payload.correctedValue) {
    memory.objections.push({
      text: payload.correctedValue,
      sourceType: 'MANUAL_CORRECTION',
      sourceId: actor._id,
    });
  }

  await memory.save();
  return memory;
};
