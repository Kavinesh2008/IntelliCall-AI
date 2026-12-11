import mongoose from 'mongoose';
import { CALL_STATUS } from '../../constants/call.js';
import { FOLLOWUP_STATUS } from '../../constants/followUp.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { LEAD_STATUS } from '../../constants/lead.js';
import { ROLES } from '../../constants/roles.js';
import { Call } from '../../models/Call.model.js';
import { FollowUp } from '../../models/FollowUp.model.js';
import { Lead } from '../../models/Lead.model.js';
import { PerformanceSnapshot } from '../../models/PerformanceSnapshot.model.js';
import { User } from '../../models/User.model.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Pure calculation helper defining exact performance formulas.
 * Kept explicit and deterministic so analytics never use fabricated numbers.
 */
export const computePerformanceRates = ({
  totalAssignedLeads = 0,
  leadsContacted = 0,
  interestedLeads = 0,
  convertedLeads = 0,
  lostLeads = 0,
  totalCalls = 0,
  answeredCalls = 0,
  completedCalls = 0,
  failedCalls = 0,
  totalDurationSeconds = 0,
  totalFollowUps = 0,
  completedFollowUps = 0,
  overdueFollowUps = 0,
}) => {
  const avgCallDurationSeconds =
    completedCalls > 0
      ? Number((totalDurationSeconds / completedCalls).toFixed(2))
      : 0;

  const conversionRatePercent =
    totalAssignedLeads > 0
      ? Number(((convertedLeads / totalAssignedLeads) * 100).toFixed(2))
      : 0;

  const followUpCompletionRatePercent =
    totalFollowUps > 0
      ? Number(((completedFollowUps / totalFollowUps) * 100).toFixed(2))
      : 0;

  return {
    totalAssignedLeads,
    leadsContacted,
    interestedLeads,
    convertedLeads,
    lostLeads,
    totalCalls,
    answeredCalls,
    completedCalls,
    failedCalls,
    totalTalkTimeSeconds: totalDurationSeconds,
    avgCallDurationSeconds,
    totalFollowUps,
    completedFollowUps,
    overdueFollowUps,
    conversionRatePercent,
    followUpCompletionRatePercent,
  };
};

export const resolvePeriodRange = ({ period = 'MONTHLY', startDate, endDate }) => {
  const now = new Date();
  if (startDate && endDate) {
    return { start: new Date(startDate), end: new Date(endDate), periodType: 'CUSTOM' };
  }

  const end = now;
  const start = new Date(now);
  if (period === 'DAILY') {
    start.setHours(0, 0, 0, 0);
  } else if (period === 'WEEKLY') {
    start.setDate(start.getDate() - 7);
  } else {
    start.setDate(start.getDate() - 30);
  }
  return { start, end, periodType: period };
};

const aggregateMetricsForMatch = async ({
  organizationId,
  branchId = null,
  userIds = null,
  start,
  end,
  includeSimulated = false,
}) => {
  const orgObjId = new mongoose.Types.ObjectId(organizationId);
  const dateFilter = { $gte: start, $lte: end };
  const branchMatch = branchId
    ? { branchId: new mongoose.Types.ObjectId(branchId) }
    : {};
  const userLeadMatch = userIds
    ? { assignedTo: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) } }
    : {};
  const userCallMatch = userIds
    ? { callerId: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) } }
    : {};

  const callMatch = {
    organizationId: orgObjId,
    ...branchMatch,
    ...userCallMatch,
    createdAt: dateFilter,
    ...(includeSimulated ? {} : { isSimulated: false }),
  };

  const [leadAgg, callAgg, simulatedCallCount, followUpAgg] = await Promise.all([
    Lead.aggregate([
      {
        $match: {
          organizationId: orgObjId,
          ...branchMatch,
          ...userLeadMatch,
          createdAt: dateFilter,
        },
      },
      {
        $group: {
          _id: null,
          totalAssignedLeads: { $sum: 1 },
          leadsContacted: {
            $sum: { $cond: [{ $ne: ['$lastContactedAt', null] }, 1, 0] },
          },
          interestedLeads: {
            $sum: { $cond: [{ $eq: ['$status', LEAD_STATUS.INTERESTED] }, 1, 0] },
          },
          convertedLeads: {
            $sum: { $cond: [{ $eq: ['$status', LEAD_STATUS.CONVERTED] }, 1, 0] },
          },
          lostLeads: {
            $sum: { $cond: [{ $eq: ['$status', LEAD_STATUS.LOST] }, 1, 0] },
          },
        },
      },
    ]),
    Call.aggregate([
      { $match: callMatch },
      {
        $group: {
          _id: null,
          totalCalls: { $sum: 1 },
          answeredCalls: {
            $sum: { $cond: [{ $ne: ['$answeredAt', null] }, 1, 0] },
          },
          completedCalls: {
            $sum: { $cond: [{ $eq: ['$status', CALL_STATUS.COMPLETED] }, 1, 0] },
          },
          failedCalls: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    [CALL_STATUS.FAILED, CALL_STATUS.NO_ANSWER, CALL_STATUS.BUSY],
                  ],
                },
                1,
                0,
              ],
            },
          },
          totalDurationSeconds: {
            $sum: {
              $cond: [
                { $eq: ['$status', CALL_STATUS.COMPLETED] },
                '$durationSeconds',
                0,
              ],
            },
          },
        },
      },
    ]),
    Call.countDocuments({
      organizationId: orgObjId,
      ...branchMatch,
      ...userCallMatch,
      createdAt: dateFilter,
      isSimulated: true,
    }),
    FollowUp.aggregate([
      {
        $match: {
          organizationId: orgObjId,
          ...branchMatch,
          ...userLeadMatch,
          createdAt: dateFilter,
        },
      },
      {
        $group: {
          _id: null,
          totalFollowUps: { $sum: 1 },
          completedFollowUps: {
            $sum: {
              $cond: [{ $eq: ['$status', FOLLOWUP_STATUS.COMPLETED] }, 1, 0],
            },
          },
          overdueFollowUps: {
            $sum: {
              $cond: [
                {
                  $and: [
                    {
                      $in: [
                        '$status',
                        [
                          FOLLOWUP_STATUS.PENDING,
                          FOLLOWUP_STATUS.RESCHEDULED,
                          FOLLOWUP_STATUS.OVERDUE,
                        ],
                      ],
                    },
                    { $lt: ['$scheduledAt', new Date()] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const metrics = computePerformanceRates({
    ...(leadAgg[0] || {}),
    ...(callAgg[0] || {}),
    ...(followUpAgg[0] || {}),
  });

  return {
    metrics,
    callDataBreakdown: {
      includeSimulatedInMetrics: includeSimulated,
      excludedSimulatedCallsCount: includeSimulated ? 0 : simulatedCallCount,
    },
  };
};

export const getEmployeeDashboard = async ({ actor, targetUserId, query }) => {
  const userId = targetUserId || actor._id.toString();

  if (
    (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) &&
    String(userId) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'You can only view your own personal performance dashboard'
    );
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  if (String(targetUser.organizationId) !== String(actor.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization analytics access is forbidden'
    );
  }

  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.branchId &&
    String(targetUser.branchId) !== String(actor.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch analytics access is forbidden'
    );
  }

  const { start, end, periodType } = resolvePeriodRange(query);
  const includeSimulated = query.includeSimulated === true;

  const { metrics, callDataBreakdown } = await aggregateMetricsForMatch({
    organizationId: actor.organizationId,
    branchId: targetUser.branchId,
    userIds: [targetUser._id],
    start,
    end,
    includeSimulated,
  });

  return {
    scope: 'EMPLOYEE',
    periodType,
    periodStart: start,
    periodEnd: end,
    employee: {
      id: targetUser._id.toString(),
      fullName: targetUser.fullName,
      role: targetUser.role,
    },
    metrics,
    callDataBreakdown,
    formulas: {
      conversionRatePercent: '(convertedLeads / totalAssignedLeads) * 100',
      followUpCompletionRatePercent: '(completedFollowUps / totalFollowUps) * 100',
      avgCallDurationSeconds: 'totalTalkTimeSeconds / completedCalls',
    },
  };
};

export const getBranchOrOrgDashboard = async ({ actor, query }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to view management analytics'
    );
  }

  let branchId = query.branchId || null;
  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (branchId && String(branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch analytics access is forbidden'
      );
    }
    branchId = actor.branchId;
  }

  let userIds = null;
  if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
    userIds = await User.find({
      organizationId: actor.organizationId,
      teamId: actor.teamId,
    }).distinct('_id');
  }

  const { start, end, periodType } = resolvePeriodRange(query);
  const includeSimulated = query.includeSimulated === true;

  const { metrics, callDataBreakdown } = await aggregateMetricsForMatch({
    organizationId: actor.organizationId,
    branchId,
    userIds,
    start,
    end,
    includeSimulated,
  });

  return {
    scope: branchId ? 'BRANCH' : 'ORGANIZATION',
    periodType,
    periodStart: start,
    periodEnd: end,
    metrics,
    callDataBreakdown,
  };
};

export const persistEmployeePerformanceSnapshot = async ({
  organizationId,
  branchId = null,
  teamId = null,
  userId,
  periodType = 'DAILY',
  periodStart,
  periodEnd,
  includeSimulated = false,
}) => {
  const { metrics } = await aggregateMetricsForMatch({
    organizationId,
    branchId,
    userIds: [userId],
    start: periodStart,
    end: periodEnd,
    includeSimulated,
  });

  return PerformanceSnapshot.findOneAndUpdate(
    {
      organizationId,
      userId,
      periodType,
      periodStart,
      includeSimulated,
    },
    {
      $set: {
        branchId,
        teamId,
        periodEnd,
        metrics,
      },
    },
    { upsert: true, new: true }
  );
};
