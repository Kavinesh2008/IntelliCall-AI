import { ACCOUNT_STATUS } from '../../constants/accountStatus.js';
import { WORK_STATUS } from '../../constants/employee.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import {
  ACTIVE_LEAD_STATUSES,
  ASSIGNMENT_MODE,
  DISTRIBUTION_STRATEGY,
  LEAD_STATUS,
} from '../../constants/lead.js';
import { NOTIFICATION_TYPES } from '../../constants/notification.js';
import { ROLES } from '../../constants/roles.js';
import { Branch } from '../../models/Branch.model.js';
import { Lead } from '../../models/Lead.model.js';
import { LeadAssignment } from '../../models/LeadAssignment.model.js';
import { Team } from '../../models/Team.model.js';
import { User } from '../../models/User.model.js';
import { emitToUser } from '../../realtime/socketServer.js';
import { ApiError } from '../../utils/ApiError.js';
import { withTransactionIfSupported } from '../../utils/dbTransaction.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { createNotification } from '../notification.service.js';

const ELIGIBLE_WORK_STATUSES = new Set([
  WORK_STATUS.AVAILABLE,
  WORK_STATUS.BUSY,
]);

const USER_PUBLIC_FIELDS = 'employeeId fullName email role branchId teamId activeLeadCount maxLeadCapacity workStatus';

/**
 * Checks whether a branch is currently within configured working days & hours.
 */
export const isWithinBranchWorkingHours = (branch, now = new Date()) => {
  if (!branch) {
    return true;
  }
  const timezone = branch.timezone || 'Asia/Kolkata';
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === 'weekday')?.value?.toUpperCase().slice(0, 3);
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  const currentHHmm = `${hour === '24' ? '00' : hour}:${minute}`;

  const workingDays = branch.workingDays || [];
  if (workingDays.length > 0 && weekday && !workingDays.includes(weekday)) {
    return false;
  }

  const start = branch.workingHours?.start || '00:00';
  const end = branch.workingHours?.end || '23:59';
  return currentHHmm >= start && currentHHmm <= end;
};

/**
 * Pure, explainable rule-based candidate scoring engine.
 */
export const scoreCandidateForLead = ({
  candidate,
  lead,
  strategy = DISTRIBUTION_STRATEGY.LEAST_ACTIVE,
  lastAssignedAtMs = 0,
  conversionRatePercent = 0,
}) => {
  const maxCap = Math.max(candidate.maxLeadCapacity || 50, 1);
  const activeCount = candidate.activeLeadCount || 0;
  const utilization = activeCount / maxCap;

  const requiredSkills = Array.isArray(lead?.requiredSkills)
    ? lead.requiredSkills
    : [];
  const candidateSkills = new Set(candidate.skills || []);
  const matchedSkills = requiredSkills.filter((s) => candidateSkills.has(s));
  const skillMatchRatio =
    requiredSkills.length > 0 ? matchedSkills.length / requiredSkills.length : 1;

  const preferredLanguage = lead?.preferredLanguage || null;
  const candidateLanguages = new Set(candidate.languages || []);
  const languageMatched = preferredLanguage
    ? candidateLanguages.has(preferredLanguage)
    : true;

  let score = 0;
  const reasons = [];

  if (strategy === DISTRIBUTION_STRATEGY.ROUND_ROBIN) {
    // Older lastAssignedAt gets higher score; never-assigned gets max priority
    const recencyPenalty = lastAssignedAtMs > 0 ? lastAssignedAtMs / 1e13 : 0;
    score = 100 - recencyPenalty - utilization * 5;
    reasons.push('Round-robin turn order based on least recent assignment');
  } else if (strategy === DISTRIBUTION_STRATEGY.WORKLOAD_BALANCED) {
    score = (1 - utilization) * 85 + (languageMatched ? 10 : 0) + skillMatchRatio * 5;
    reasons.push(
      `Workload utilization ${(utilization * 100).toFixed(1)}% (${activeCount}/${maxCap})`
    );
  } else if (strategy === DISTRIBUTION_STRATEGY.SKILL_BASED) {
    const workloadPoints = (1 - utilization) * 35;
    const skillPoints = skillMatchRatio * 35;
    const languagePoints = languageMatched ? 20 : 0;
    const conversionPoints = Math.min(conversionRatePercent, 100) * 0.1;
    score = workloadPoints + skillPoints + languagePoints + conversionPoints;
    reasons.push(
      `Skill match ${(skillMatchRatio * 100).toFixed(0)}%, language ${languageMatched ? 'matched' : 'unmatched'}, workload ${(utilization * 100).toFixed(1)}%`
    );
  } else {
    // LEAST_ACTIVE default
    score = 100 - activeCount + (languageMatched ? 5 : 0) + skillMatchRatio * 5;
    reasons.push(`Active leads: ${activeCount}/${maxCap}`);
  }

  return {
    candidateId: String(candidate._id),
    score: Number(score.toFixed(4)),
    activeLeadCount: activeCount,
    maxLeadCapacity: maxCap,
    utilizationPercent: Number((utilization * 100).toFixed(2)),
    matchedSkills,
    languageMatched,
    reasons,
  };
};

const ensureDistributionPermission = (actor) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to assign or distribute leads'
    );
  }
  if (!actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization'
    );
  }
};

const ensureLeadWithinActorScope = (actor, lead) => {
  if (String(lead.organizationId) !== String(actor.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization lead assignment is forbidden'
    );
  }
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    (!actor.branchId || String(actor.branchId) !== String(lead.branchId))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch lead assignment is forbidden'
    );
  }
};

const getEligibleCandidatesForLead = async ({
  organizationId,
  branchId,
  teamId = null,
  lead = null,
  strategy = DISTRIBUTION_STRATEGY.LEAST_ACTIVE,
  respectWorkingHours = false,
}) => {
  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Target branch does not exist'
    );
  }
  if (String(branch.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: branch belongs to another organization'
    );
  }
  if (branch.status !== 'ACTIVE') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Target branch is inactive'
    );
  }

  if (respectWorkingHours && !isWithinBranchWorkingHours(branch)) {
    return {
      candidates: [],
      blockedReason: `Branch '${branch.code}' is currently outside working hours`,
    };
  }

  const userFilter = {
    organizationId,
    branchId,
    role: { $in: [ROLES.TELECALLER, ROLES.EMPLOYEE] },
    status: ACCOUNT_STATUS.ACTIVE,
    isAvailableForLeads: true,
    workStatus: { $in: [...ELIGIBLE_WORK_STATUSES] },
    $expr: { $lt: ['$activeLeadCount', '$maxLeadCapacity'] },
  };

  if (teamId) {
    const team = await Team.findOne({ _id: teamId, organizationId, branchId });
    if (!team || team.status !== 'ACTIVE') {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Target team is inactive or does not belong to this branch'
      );
    }
    userFilter.teamId = teamId;
  }

  const users = await User.find(userFilter);
  if (users.length === 0) {
    return {
      candidates: [],
      blockedReason: 'No active, available telecallers under capacity in scope',
    };
  }

  const userIds = users.map((u) => u._id);
  const latestAssignments = await LeadAssignment.aggregate([
    { $match: { organizationId, assignedTo: { $in: userIds } } },
    { $sort: { assignedAt: -1 } },
    { $group: { _id: '$assignedTo', lastAssignedAt: { $first: '$assignedAt' } } },
  ]);
  const lastAssignedMap = new Map(
    latestAssignments.map((row) => [
      String(row._id),
      new Date(row.lastAssignedAt).getTime(),
    ])
  );

  const ranked = users
    .map((candidate) => ({
      user: candidate,
      evaluation: scoreCandidateForLead({
        candidate,
        lead,
        strategy,
        lastAssignedAtMs: lastAssignedMap.get(String(candidate._id)) || 0,
      }),
    }))
    .sort((a, b) => b.evaluation.score - a.evaluation.score);

  return { candidates: ranked, blockedReason: null };
};

const executeAtomicLeadAssignment = async ({
  actor,
  lead,
  targetUser,
  mode,
  strategy = null,
  reason = null,
  explanation = null,
}) => {
  const previousAssigneeId = lead.assignedTo || null;
  if (
    previousAssigneeId &&
    String(previousAssigneeId) === String(targetUser._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Lead is already assigned to this employee'
    );
  }

  const isLeadActive = ACTIVE_LEAD_STATUSES.includes(lead.status);

  const txResult = await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};

    // Atomically reserve capacity slot on target employee
    const reservedTarget = await User.findOneAndUpdate(
      {
        _id: targetUser._id,
        organizationId: lead.organizationId,
        branchId: lead.branchId,
        status: ACCOUNT_STATUS.ACTIVE,
        $expr: { $lt: ['$activeLeadCount', '$maxLeadCapacity'] },
      },
      { $inc: { activeLeadCount: isLeadActive ? 1 : 0 } },
      { new: true, ...sessionOpts }
    );

    if (!reservedTarget) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Selected employee is no longer eligible or has reached maximum lead capacity'
      );
    }

    // Optimistic concurrency guard: only update if assignee has not changed mid-flight
    const nextStatus =
      lead.status === LEAD_STATUS.NEW ? LEAD_STATUS.ASSIGNED : lead.status;

    const updatedLead = await Lead.findOneAndUpdate(
      {
        _id: lead._id,
        assignedTo: previousAssigneeId,
      },
      {
        $set: {
          assignedTo: reservedTarget._id,
          assignedTeamId: reservedTarget.teamId || null,
          status: nextStatus,
          updatedBy: actor._id,
        },
        $push: {
          ...(nextStatus !== lead.status
            ? {
                statusHistory: {
                  fromStatus: lead.status,
                  toStatus: nextStatus,
                  changedBy: actor._id,
                  reason: reason || `Assigned via ${mode}`,
                },
              }
            : {}),
          timeline: {
            type: previousAssigneeId ? 'LEAD_REASSIGNED' : 'LEAD_ASSIGNED',
            summary: `Lead assigned to ${reservedTarget.fullName} (${mode})`,
            actorId: actor._id,
            metadata: {
              previousAssigneeId: previousAssigneeId
                ? String(previousAssigneeId)
                : null,
              assignedTo: String(reservedTarget._id),
              mode,
              strategy,
            },
          },
        },
      },
      { new: true, ...sessionOpts }
    )
      .populate('customerId', 'customerCode name primaryPhone email')
      .populate('assignedTo', USER_PUBLIC_FIELDS);

    if (!updatedLead) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Concurrent lead assignment conflict detected. Please retry.'
      );
    }

    if (previousAssigneeId && isLeadActive) {
      await User.findOneAndUpdate(
        { _id: previousAssigneeId, activeLeadCount: { $gt: 0 } },
        { $inc: { activeLeadCount: -1 } },
        sessionOpts
      );
    }

    const [assignment] = await LeadAssignment.create(
      [
        {
          organizationId: lead.organizationId,
          branchId: lead.branchId,
          leadId: lead._id,
          previousAssigneeId,
          assignedTo: reservedTarget._id,
          assignedBy: actor._id,
          teamId: reservedTarget.teamId || null,
          mode,
          strategy,
          reason,
          explanation,
        },
      ],
      sessionOpts
    );

    return { lead: updatedLead, assignment };
  });

  emitToUser(targetUser._id, 'lead:assigned', {
    leadId: txResult.lead._id.toString(),
    leadCode: txResult.lead.leadCode,
    title: txResult.lead.title,
    mode,
    strategy,
  });

  await createNotification({
    organizationId: txResult.lead.organizationId,
    branchId: txResult.lead.branchId,
    recipientId: targetUser._id,
    type: NOTIFICATION_TYPES.LEAD_ASSIGNED,
    title: `Lead ${txResult.lead.leadCode} assigned to you`,
    message: `${txResult.lead.title} (${mode} assignment)`,
    entityType: 'Lead',
    entityId: txResult.lead._id,
    dedupeKey: `lead-assign:${txResult.lead._id.toString()}:${targetUser._id.toString()}:${Date.now()}`,
  }).catch(() => {});

  return txResult;
};

export const autoAssignLead = async ({ actor, payload }) => {
  ensureDistributionPermission(actor);

  const lead = await Lead.findById(payload.leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  ensureLeadWithinActorScope(actor, lead);

  if (!ACTIVE_LEAD_STATUSES.includes(lead.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Cannot auto-assign a lead in terminal status '${lead.status}'`
    );
  }

  const strategy = payload.strategy || DISTRIBUTION_STRATEGY.LEAST_ACTIVE;
  const teamId =
    payload.teamId ||
    (actor.role === ROLES.TEAM_LEADER ? actor.teamId : null);

  const { candidates, blockedReason } = await getEligibleCandidatesForLead({
    organizationId: lead.organizationId,
    branchId: lead.branchId,
    teamId,
    lead,
    strategy,
    respectWorkingHours: Boolean(payload.respectWorkingHours),
  });

  if (candidates.length === 0) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      blockedReason || 'No eligible telecaller available for auto-assignment'
    );
  }

  const selected = candidates[0];
  const explanation = {
    strategy,
    selectedCandidate: selected.evaluation,
    evaluatedCandidatesCount: candidates.length,
    runnerUp: candidates[1]?.evaluation || null,
  };

  return executeAtomicLeadAssignment({
    actor,
    lead,
    targetUser: selected.user,
    mode: ASSIGNMENT_MODE.AUTO,
    strategy,
    reason: payload.reason || `Rule-based auto-assignment (${strategy})`,
    explanation,
  });
};

export const manualAssignLead = async ({ actor, payload }) => {
  ensureDistributionPermission(actor);

  const lead = await Lead.findById(payload.leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  ensureLeadWithinActorScope(actor, lead);

  const targetUser = await User.findById(payload.assignedTo);
  if (!targetUser) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Target employee not found');
  }

  if (String(targetUser.organizationId) !== String(lead.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot assign lead to an employee from another organization'
    );
  }
  if (String(targetUser.branchId) !== String(lead.branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Target employee must belong to the same branch as the lead'
    );
  }
  if (targetUser.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign leads to an inactive or suspended employee'
    );
  }

  return executeAtomicLeadAssignment({
    actor,
    lead,
    targetUser,
    mode: ASSIGNMENT_MODE.MANUAL,
    reason: payload.reason || 'Manual manager assignment',
    explanation: {
      mode: ASSIGNMENT_MODE.MANUAL,
      assignedByRole: actor.role,
      targetUtilization: `${targetUser.activeLeadCount}/${targetUser.maxLeadCapacity}`,
    },
  });
};

export const bulkAssignLeads = async ({ actor, payload }) => {
  ensureDistributionPermission(actor);

  const results = {
    assignedCount: 0,
    failedCount: 0,
    assignments: [],
    errors: [],
  };

  for (const leadId of payload.leadIds) {
    try {
      const outcome = payload.assignedTo
        ? await manualAssignLead({
            actor,
            payload: {
              leadId,
              assignedTo: payload.assignedTo,
              reason: payload.reason || 'Bulk manual assignment',
            },
          })
        : await autoAssignLead({
            actor,
            payload: {
              leadId,
              teamId: payload.teamId,
              strategy: payload.strategy,
              respectWorkingHours: payload.respectWorkingHours,
              reason: payload.reason || 'Bulk rule-based assignment',
            },
          });

      results.assignedCount += 1;
      results.assignments.push({
        leadId,
        assignedTo: outcome.assignment.assignedTo,
      });
    } catch (error) {
      results.failedCount += 1;
      results.errors.push({ leadId, message: error.message });
    }
  }

  return results;
};

export const rebalanceUnassignedLeads = async ({ actor, payload }) => {
  ensureDistributionPermission(actor);

  const branchId =
    actor.role === ROLES.SUPER_ADMIN
      ? payload.branchId || actor.branchId
      : actor.branchId;

  if (!branchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'branchId is required for lead rebalancing'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }
  if (String(branch.organizationId) !== String(actor.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization branch rebalancing is forbidden'
    );
  }

  const unassignedLeads = await Lead.find({
    organizationId: actor.organizationId,
    branchId,
    assignedTo: null,
    status: { $in: ACTIVE_LEAD_STATUSES },
  })
    .sort({ priority: -1, createdAt: 1 })
    .limit(payload.limit || 50);

  let assignedCount = 0;
  const failures = [];

  for (const lead of unassignedLeads) {
    try {
      await autoAssignLead({
        actor,
        payload: {
          leadId: lead._id.toString(),
          teamId: payload.teamId,
          strategy: payload.strategy || DISTRIBUTION_STRATEGY.WORKLOAD_BALANCED,
          respectWorkingHours: payload.respectWorkingHours,
          reason: 'Automated rebalancing of unassigned leads',
        },
      });
      assignedCount += 1;
    } catch (error) {
      failures.push({ leadId: lead._id.toString(), message: error.message });
    }
  }

  return {
    scannedCount: unassignedLeads.length,
    assignedCount,
    failedCount: failures.length,
    failures,
  };
};

export const previewEligibility = async ({ actor, query }) => {
  ensureDistributionPermission(actor);

  const branchId =
    actor.role === ROLES.SUPER_ADMIN
      ? query.branchId || actor.branchId
      : actor.branchId;

  if (!branchId) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'branchId is required');
  }
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    query.branchId &&
    String(query.branchId) !== String(actor.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch access is forbidden'
    );
  }

  const requiredSkills = query.requiredSkills
    ? query.requiredSkills
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    : [];

  const { candidates, blockedReason } = await getEligibleCandidatesForLead({
    organizationId: actor.organizationId,
    branchId,
    teamId: query.teamId || null,
    lead: {
      requiredSkills,
      preferredLanguage: query.preferredLanguage || null,
    },
    strategy: query.strategy || DISTRIBUTION_STRATEGY.LEAST_ACTIVE,
    respectWorkingHours: Boolean(query.respectWorkingHours),
  });

  return {
    blockedReason,
    eligibleCandidates: candidates.map((c) => ({
      employee: {
        id: c.user._id.toString(),
        fullName: c.user.fullName,
        email: c.user.email,
        workStatus: c.user.workStatus,
      },
      evaluation: c.evaluation,
    })),
  };
};

export const getLeadAssignmentHistory = async ({ actor, leadId, query }) => {
  ensureDistributionPermission(actor);
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  ensureLeadWithinActorScope(actor, lead);

  const { page, limit, skip } = parsePagination(query);
  const filter = { organizationId: lead.organizationId, leadId: lead._id };

  const [assignments, total] = await Promise.all([
    LeadAssignment.find(filter)
      .populate('previousAssigneeId', USER_PUBLIC_FIELDS)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .populate('assignedBy', USER_PUBLIC_FIELDS)
      .sort({ assignedAt: -1 })
      .skip(skip)
      .limit(limit),
    LeadAssignment.countDocuments(filter),
  ]);

  return {
    assignments,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};
