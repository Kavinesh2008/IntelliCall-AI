import { CALL_OUTCOME } from '../../constants/call.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import {
  ACTIVE_LEAD_STATUSES,
  LEAD_SOURCE,
  LEAD_STATUS,
} from '../../constants/lead.js';
import { ROLES } from '../../constants/roles.js';
import { Call } from '../../models/Call.model.js';
import { FollowUp } from '../../models/FollowUp.model.js';
import { Lead } from '../../models/Lead.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { ensureLeadAccess } from '../lead.service.js';

export const DEFAULT_SCORING_WEIGHTS = Object.freeze({
  baseScore: 30,
  interestedStatusBonus: 25,
  followUpStatusBonus: 15,
  contactedStatusBonus: 10,
  positiveOutcomeBonus: 15,
  interactionBonusPerCall: 5,
  maxInteractionBonus: 15,
  referralSourceBonus: 10,
  websiteSourceBonus: 7,
  overdueFollowUpPenalty: 10,
  staleInactivityPenalty: 15,
  staleThresholdDays: 7,
});

/**
 * Pure explainable rule-based lead priority & engagement scoring.
 * Explicitly labeled RULE_BASED_HEURISTIC (never claims to be ML).
 */
export const computeExplainableLeadScore = ({
  lead,
  totalCalls = 0,
  positiveOutcomeCalls = 0,
  overdueFollowUps = 0,
  weights = DEFAULT_SCORING_WEIGHTS,
  now = new Date(),
}) => {
  let score = weights.baseScore;
  const factors = [{ factor: 'BASE_SCORE', impact: weights.baseScore, detail: 'Baseline lead score' }];

  if (lead.status === LEAD_STATUS.INTERESTED) {
    score += weights.interestedStatusBonus;
    factors.push({
      factor: 'CUSTOMER_INTEREST',
      impact: weights.interestedStatusBonus,
      detail: 'Lead is marked INTERESTED',
    });
  } else if (lead.status === LEAD_STATUS.FOLLOW_UP) {
    score += weights.followUpStatusBonus;
    factors.push({
      factor: 'ACTIVE_FOLLOW_UP',
      impact: weights.followUpStatusBonus,
      detail: 'Lead is actively in FOLLOW_UP stage',
    });
  } else if (lead.status === LEAD_STATUS.CONTACTED) {
    score += weights.contactedStatusBonus;
    factors.push({
      factor: 'CONTACTED',
      impact: weights.contactedStatusBonus,
      detail: 'Initial contact established',
    });
  }

  if (positiveOutcomeCalls > 0) {
    score += weights.positiveOutcomeBonus;
    factors.push({
      factor: 'POSITIVE_CALL_OUTCOMES',
      impact: weights.positiveOutcomeBonus,
      detail: `${positiveOutcomeCalls} positive call outcome(s) recorded`,
    });
  }

  if (totalCalls > 0) {
    const interactionPoints = Math.min(
      totalCalls * weights.interactionBonusPerCall,
      weights.maxInteractionBonus
    );
    score += interactionPoints;
    factors.push({
      factor: 'ENGAGEMENT_VOLUME',
      impact: interactionPoints,
      detail: `${totalCalls} recorded call interaction(s)`,
    });
  }

  if (lead.source === LEAD_SOURCE.REFERRAL) {
    score += weights.referralSourceBonus;
    factors.push({
      factor: 'LEAD_SOURCE_REFERRAL',
      impact: weights.referralSourceBonus,
      detail: 'High-intent referral source',
    });
  } else if (lead.source === LEAD_SOURCE.WEBSITE) {
    score += weights.websiteSourceBonus;
    factors.push({
      factor: 'LEAD_SOURCE_WEBSITE',
      impact: weights.websiteSourceBonus,
      detail: 'Inbound website inquiry',
    });
  }

  const lastActivity = lead.lastContactedAt || lead.createdAt || now;
  const daysSinceActivity = Math.floor(
    (now.getTime() - new Date(lastActivity).getTime()) / (24 * 60 * 60 * 1000)
  );
  const isStale =
    ACTIVE_LEAD_STATUSES.includes(lead.status) &&
    daysSinceActivity >= weights.staleThresholdDays;

  if (isStale) {
    score -= weights.staleInactivityPenalty;
    factors.push({
      factor: 'INACTIVITY_STALENESS',
      impact: -weights.staleInactivityPenalty,
      detail: `No contact recorded for ${daysSinceActivity} day(s)`,
    });
  }

  if (overdueFollowUps > 0) {
    score -= weights.overdueFollowUpPenalty;
    factors.push({
      factor: 'OVERDUE_FOLLOWUP',
      impact: -weights.overdueFollowUpPenalty,
      detail: `${overdueFollowUps} overdue follow-up(s) requiring attention`,
    });
  }

  const priorityScore = Math.max(0, Math.min(100, Math.round(score)));
  const engagementScore = Math.min(
    100,
    totalCalls * 20 + positiveOutcomeCalls * 25
  );

  let priorityCategory = 'LOW';
  let conversionLikelihoodBand = 'LOW';
  if (priorityScore >= 80) {
    priorityCategory = 'CRITICAL';
    conversionLikelihoodBand = 'HIGH';
  } else if (priorityScore >= 60) {
    priorityCategory = 'HIGH';
    conversionLikelihoodBand = 'MODERATE';
  } else if (priorityScore >= 40) {
    priorityCategory = 'MEDIUM';
    conversionLikelihoodBand = 'MODERATE';
  }

  let recommendedNextAction = 'Schedule initial outreach call';
  if (overdueFollowUps > 0) {
    recommendedNextAction = 'Complete overdue follow-up immediately';
  } else if (isStale) {
    recommendedNextAction = 'Re-engage stale lead via call or follow-up';
  } else if (lead.status === LEAD_STATUS.INTERESTED) {
    recommendedNextAction = 'Send proposal and confirm closing timeline';
  }

  return {
    modelType: 'RULE_BASED_HEURISTIC',
    isMachineLearning: false,
    priorityScore,
    engagementScore,
    priorityCategory,
    conversionLikelihoodBand,
    followUpUrgency: overdueFollowUps > 0 ? 'URGENT' : isStale ? 'HIGH' : 'NORMAL',
    isStale,
    daysSinceLastActivity: daysSinceActivity,
    factors,
    recommendedNextAction,
  };
};

export const evaluateLeadIntelligence = async ({ actor, leadId }) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  await ensureLeadAccess(actor, lead);

  const [totalCalls, positiveOutcomeCalls, overdueFollowUps] =
    await Promise.all([
      Call.countDocuments({ organizationId: lead.organizationId, leadId: lead._id }),
      Call.countDocuments({
        organizationId: lead.organizationId,
        leadId: lead._id,
        outcome: {
          $in: [CALL_OUTCOME.INTERESTED, CALL_OUTCOME.CALLBACK_REQUESTED],
        },
      }),
      FollowUp.countDocuments({
        organizationId: lead.organizationId,
        leadId: lead._id,
        status: { $in: ['PENDING', 'RESCHEDULED', 'OVERDUE'] },
        scheduledAt: { $lt: new Date() },
      }),
    ]);

  const intelligence = computeExplainableLeadScore({
    lead,
    totalCalls,
    positiveOutcomeCalls,
    overdueFollowUps,
  });

  lead.priorityScore = intelligence.priorityScore;
  lead.priorityExplanation = `${intelligence.priorityCategory}: ${intelligence.recommendedNextAction}`;
  await lead.save();

  return {
    leadId: lead._id.toString(),
    leadCode: lead.leadCode,
    title: lead.title,
    status: lead.status,
    intelligence,
  };
};

export const listPrioritizedLeads = async ({ actor, query }) => {
  if (actor.role === ROLES.EMPLOYEE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Employees do not have permission to access lead intelligence'
    );
  }

  const filter = {
    organizationId: actor.organizationId,
    status: { $in: ACTIVE_LEAD_STATUSES },
  };
  if (actor.role !== ROLES.SUPER_ADMIN) {
    filter.branchId = actor.branchId;
  } else if (query.branchId) {
    filter.branchId = query.branchId;
  }
  if (actor.role === ROLES.TELECALLER) {
    filter.assignedTo = actor._id;
  }

  const leads = await Lead.find(filter).sort({ createdAt: -1 }).limit(100);
  const scored = [];

  for (const lead of leads) {
    const [totalCalls, positiveOutcomeCalls, overdueFollowUps] =
      await Promise.all([
        Call.countDocuments({ organizationId: lead.organizationId, leadId: lead._id }),
        Call.countDocuments({
          organizationId: lead.organizationId,
          leadId: lead._id,
          outcome: {
            $in: [CALL_OUTCOME.INTERESTED, CALL_OUTCOME.CALLBACK_REQUESTED],
          },
        }),
        FollowUp.countDocuments({
          organizationId: lead.organizationId,
          leadId: lead._id,
          status: { $in: ['PENDING', 'RESCHEDULED', 'OVERDUE'] },
          scheduledAt: { $lt: new Date() },
        }),
      ]);

    const intelligence = computeExplainableLeadScore({
      lead,
      totalCalls,
      positiveOutcomeCalls,
      overdueFollowUps,
    });

    if (query.staleOnly && !intelligence.isStale) {
      continue;
    }

    scored.push({
      leadId: lead._id.toString(),
      leadCode: lead.leadCode,
      title: lead.title,
      status: lead.status,
      assignedTo: lead.assignedTo ? lead.assignedTo.toString() : null,
      intelligence,
    });
  }

  scored.sort((a, b) => b.intelligence.priorityScore - a.intelligence.priorityScore);
  return { leads: scored };
};
