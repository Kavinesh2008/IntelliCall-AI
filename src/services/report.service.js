import mongoose from 'mongoose';
import { CALL_STATUS } from '../constants/call.js';
import { FOLLOWUP_STATUS } from '../constants/followUp.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { LEAD_STATUS } from '../constants/lead.js';
import { ROLES } from '../constants/roles.js';
import { TASK_STATUS } from '../constants/task.js';
import { Branch } from '../models/Branch.model.js';
import { Call } from '../models/Call.model.js';
import { Customer } from '../models/Customer.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Lead } from '../models/Lead.model.js';
import { Task } from '../models/Task.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { serializeToCsv } from '../utils/csv.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const ensureReportPermission = (actor) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to access BI reports'
    );
  }
  if (!actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization'
    );
  }
};

const resolveScopedMatch = (actor, query = {}) => {
  ensureReportPermission(actor);
  const match = {
    organizationId: new mongoose.Types.ObjectId(actor.organizationId),
  };

  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an authorized branch'
      );
    }
    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch reporting is forbidden'
      );
    }
    match.branchId = new mongoose.Types.ObjectId(actor.branchId);
  } else if (query.branchId) {
    match.branchId = new mongoose.Types.ObjectId(query.branchId);
  }

  if (query.startDate || query.endDate) {
    match.createdAt = {};
    if (query.startDate) match.createdAt.$gte = new Date(query.startDate);
    if (query.endDate) match.createdAt.$lte = new Date(query.endDate);
  }

  return match;
};

export const getOrganizationOverviewReport = async ({ actor, query }) => {
  const baseMatch = resolveScopedMatch(actor, query);
  const includeSimulated = query.includeSimulated === true;

  const callMatch = {
    ...baseMatch,
    ...(includeSimulated ? {} : { isSimulated: false }),
  };

  const [
    totalCustomers,
    leadsByStatus,
    leadsBySource,
    callsByStatus,
    callsByOutcome,
    followUpsByStatus,
    tasksByStatus,
  ] = await Promise.all([
    Customer.countDocuments(baseMatch),
    Lead.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Lead.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]),
    Call.aggregate([
      { $match: callMatch },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalDuration: { $sum: '$durationSeconds' },
        },
      },
    ]),
    Call.aggregate([
      { $match: { ...callMatch, outcome: { $ne: null } } },
      { $group: { _id: '$outcome', count: { $sum: 1 } } },
    ]),
    FollowUp.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  return {
    includeSimulatedCalls: includeSimulated,
    totalCustomers,
    leadsByStatus,
    leadsBySource,
    callsByStatus,
    callsByOutcome,
    followUpsByStatus,
    tasksByStatus,
  };
};

export const getBranchComparisonReport = async ({ actor, query }) => {
  const baseMatch = resolveScopedMatch(actor, query);
  const { page, limit, skip } = parsePagination(query);
  const includeSimulated = query.includeSimulated === true;

  const branchFilter = {
    organizationId: baseMatch.organizationId,
    ...(baseMatch.branchId ? { _id: baseMatch.branchId } : {}),
  };

  const [branches, total] = await Promise.all([
    Branch.find(branchFilter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Branch.countDocuments(branchFilter),
  ]);

  const branchIds = branches.map((b) => b._id);

  const [leadStats, callStats] = await Promise.all([
    Lead.aggregate([
      { ...{ $match: { ...baseMatch, branchId: { $in: branchIds } } } },
      {
        $group: {
          _id: '$branchId',
          totalLeads: { $sum: 1 },
          convertedLeads: {
            $sum: { $cond: [{ $eq: ['$status', LEAD_STATUS.CONVERTED] }, 1, 0] },
          },
        },
      },
    ]),
    Call.aggregate([
      {
        $match: {
          ...baseMatch,
          branchId: { $in: branchIds },
          ...(includeSimulated ? {} : { isSimulated: false }),
        },
      },
      {
        $group: {
          _id: '$branchId',
          totalCalls: { $sum: 1 },
          completedCalls: {
            $sum: { $cond: [{ $eq: ['$status', CALL_STATUS.COMPLETED] }, 1, 0] },
          },
          totalDurationSeconds: { $sum: '$durationSeconds' },
        },
      },
    ]),
  ]);

  const leadMap = new Map(leadStats.map((r) => [String(r._id), r]));
  const callMap = new Map(callStats.map((r) => [String(r._id), r]));

  const rows = branches.map((b) => {
    const l = leadMap.get(String(b._id)) || { totalLeads: 0, convertedLeads: 0 };
    const c = callMap.get(String(b._id)) || {
      totalCalls: 0,
      completedCalls: 0,
      totalDurationSeconds: 0,
    };
    return {
      branchId: b._id.toString(),
      branchCode: b.code,
      branchName: b.name,
      totalLeads: l.totalLeads,
      convertedLeads: l.convertedLeads,
      conversionRatePercent:
        l.totalLeads > 0
          ? Number(((l.convertedLeads / l.totalLeads) * 100).toFixed(2))
          : 0,
      totalCalls: c.totalCalls,
      completedCalls: c.completedCalls,
      avgCallDurationSeconds:
        c.completedCalls > 0
          ? Number((c.totalDurationSeconds / c.completedCalls).toFixed(2))
          : 0,
    };
  });

  return {
    branches: rows,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getEmployeePerformanceReport = async ({ actor, query }) => {
  const baseMatch = resolveScopedMatch(actor, query);
  const { page, limit, skip } = parsePagination(query);
  const includeSimulated = query.includeSimulated === true;

  const userFilter = {
    organizationId: baseMatch.organizationId,
    ...(baseMatch.branchId ? { branchId: baseMatch.branchId } : {}),
    ...(query.teamId ? { teamId: new mongoose.Types.ObjectId(query.teamId) } : {}),
    ...(query.employeeId
      ? { _id: new mongoose.Types.ObjectId(query.employeeId) }
      : {}),
  };

  const [users, total] = await Promise.all([
    User.find(userFilter)
      .select('employeeId fullName email role branchId teamId')
      .sort({ fullName: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(userFilter),
  ]);

  const userIds = users.map((u) => u._id);
  const [leadAgg, callAgg, followUpAgg, taskAgg] = await Promise.all([
    Lead.aggregate([
      { $match: { ...baseMatch, assignedTo: { $in: userIds } } },
      {
        $group: {
          _id: '$assignedTo',
          totalLeads: { $sum: 1 },
          convertedLeads: {
            $sum: { $cond: [{ $eq: ['$status', LEAD_STATUS.CONVERTED] }, 1, 0] },
          },
        },
      },
    ]),
    Call.aggregate([
      {
        $match: {
          ...baseMatch,
          callerId: { $in: userIds },
          ...(includeSimulated ? {} : { isSimulated: false }),
        },
      },
      {
        $group: {
          _id: '$callerId',
          totalCalls: { $sum: 1 },
          completedCalls: {
            $sum: { $cond: [{ $eq: ['$status', CALL_STATUS.COMPLETED] }, 1, 0] },
          },
          totalDurationSeconds: { $sum: '$durationSeconds' },
        },
      },
    ]),
    FollowUp.aggregate([
      { $match: { ...baseMatch, assignedTo: { $in: userIds } } },
      {
        $group: {
          _id: '$assignedTo',
          totalFollowUps: { $sum: 1 },
          completedFollowUps: {
            $sum: {
              $cond: [{ $eq: ['$status', FOLLOWUP_STATUS.COMPLETED] }, 1, 0],
            },
          },
        },
      },
    ]),
    Task.aggregate([
      { $match: { ...baseMatch, assignedTo: { $in: userIds } } },
      {
        $group: {
          _id: '$assignedTo',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUS.COMPLETED] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const mapById = (arr) => new Map(arr.map((r) => [String(r._id), r]));
  const lMap = mapById(leadAgg);
  const cMap = mapById(callAgg);
  const fMap = mapById(followUpAgg);
  const tMap = mapById(taskAgg);

  const employees = users.map((u) => {
    const id = String(u._id);
    const l = lMap.get(id) || { totalLeads: 0, convertedLeads: 0 };
    const c = cMap.get(id) || {
      totalCalls: 0,
      completedCalls: 0,
      totalDurationSeconds: 0,
    };
    const f = fMap.get(id) || { totalFollowUps: 0, completedFollowUps: 0 };
    const t = tMap.get(id) || { totalTasks: 0, completedTasks: 0 };

    return {
      employeeId: u.employeeId || id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      totalLeads: l.totalLeads,
      convertedLeads: l.convertedLeads,
      conversionRatePercent:
        l.totalLeads > 0
          ? Number(((l.convertedLeads / l.totalLeads) * 100).toFixed(2))
          : 0,
      totalCalls: c.totalCalls,
      completedCalls: c.completedCalls,
      avgCallDurationSeconds:
        c.completedCalls > 0
          ? Number((c.totalDurationSeconds / c.completedCalls).toFixed(2))
          : 0,
      totalFollowUps: f.totalFollowUps,
      completedFollowUps: f.completedFollowUps,
      totalTasks: t.totalTasks,
      completedTasks: t.completedTasks,
    };
  });

  return {
    employees,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getTeamPerformanceReport = async ({ actor, query }) => {
  const baseMatch = resolveScopedMatch(actor, query);
  const { page, limit, skip } = parsePagination(query);

  const teamFilter = {
    organizationId: baseMatch.organizationId,
    ...(baseMatch.branchId ? { branchId: baseMatch.branchId } : {}),
  };

  const [teams, total] = await Promise.all([
    Team.find(teamFilter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Team.countDocuments(teamFilter),
  ]);

  const rows = [];
  for (const team of teams) {
    const memberIds = await User.find({
      organizationId: baseMatch.organizationId,
      teamId: team._id,
    }).distinct('_id');

    const [totalLeads, convertedLeads] = await Promise.all([
      Lead.countDocuments({ ...baseMatch, assignedTo: { $in: memberIds } }),
      Lead.countDocuments({
        ...baseMatch,
        assignedTo: { $in: memberIds },
        status: LEAD_STATUS.CONVERTED,
      }),
    ]);

    rows.push({
      teamId: team._id.toString(),
      teamCode: team.code,
      teamName: team.name,
      memberCount: memberIds.length,
      totalLeads,
      convertedLeads,
    });
  }

  return {
    teams: rows,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const exportReportCsv = async ({ actor, query }) => {
  const reportType = query.reportType || 'employees';

  if (reportType === 'branches') {
    const { branches } = await getBranchComparisonReport({
      actor,
      query: { ...query, page: 1, limit: 100 },
    });
    const headers = [
      { key: 'branchCode', label: 'Branch Code' },
      { key: 'branchName', label: 'Branch Name' },
      { key: 'totalLeads', label: 'Total Leads' },
      { key: 'convertedLeads', label: 'Converted Leads' },
      { key: 'conversionRatePercent', label: 'Conversion Rate %' },
      { key: 'totalCalls', label: 'Total Calls' },
      { key: 'completedCalls', label: 'Completed Calls' },
      { key: 'avgCallDurationSeconds', label: 'Avg Duration (s)' },
    ];
    return {
      filename: 'intellicall-branch-report.csv',
      csvContent: serializeToCsv(headers, branches),
    };
  }

  const { employees } = await getEmployeePerformanceReport({
    actor,
    query: { ...query, page: 1, limit: 100 },
  });
  const headers = [
    { key: 'employeeId', label: 'Employee ID' },
    { key: 'fullName', label: 'Full Name' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role' },
    { key: 'totalLeads', label: 'Total Leads' },
    { key: 'convertedLeads', label: 'Converted Leads' },
    { key: 'conversionRatePercent', label: 'Conversion Rate %' },
    { key: 'totalCalls', label: 'Total Calls' },
    { key: 'completedCalls', label: 'Completed Calls' },
    { key: 'avgCallDurationSeconds', label: 'Avg Duration (s)' },
    { key: 'totalFollowUps', label: 'Total Follow-ups' },
    { key: 'completedFollowUps', label: 'Completed Follow-ups' },
  ];

  return {
    filename: 'intellicall-employee-performance-report.csv',
    csvContent: serializeToCsv(headers, employees),
  };
};
