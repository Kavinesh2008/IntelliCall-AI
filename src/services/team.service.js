import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { BRANCH_STATUS } from '../constants/branch.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ROLES } from '../constants/roles.js';
import { TEAM_STATUS } from '../constants/team.js';
import { Branch } from '../models/Branch.model.js';
import { Organization } from '../models/Organization.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransactionIfSupported } from '../utils/dbTransaction.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';
import { sanitizeUser } from './auth.service.js';

const LEADER_PUBLIC_FIELDS = 'employeeId fullName email phone role status';

const mergeSubdocument = (current, updates) => ({
  ...(current?.toObject ? current.toObject() : current || {}),
  ...updates,
});

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access teams'
    );
  }
  return actor.organizationId;
};

const extractId = (val) =>
  val && val._id ? String(val._id) : val ? String(val) : null;

const ensureTeamAccess = (actor, team, { requireManagerial = false } = {}) => {
  const actorOrgId = ensureActorOrg(actor);

  if (extractId(team.organizationId) !== extractId(actorOrgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization team access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (!actor.branchId || extractId(actor.branchId) !== extractId(team.branchId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch team access is forbidden'
    );
  }

  if (actor.role === ROLES.BRANCH_ADMIN || actor.role === ROLES.BRANCH_MANAGER) {
    return;
  }

  const isOwnTeam =
    (actor.teamId && extractId(actor.teamId) === extractId(team._id)) ||
    (team.teamLeaderId &&
      extractId(team.teamLeaderId) === extractId(actor._id));

  if (!isOwnTeam) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: you can only access your assigned team'
    );
  }

  if (requireManagerial && actor.role !== ROLES.TEAM_LEADER) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to manage team members'
    );
  }
};

const validateTeamLeaderCandidate = async (
  teamLeaderId,
  organizationId,
  branchId
) => {
  const leader = await User.findById(teamLeaderId);
  if (!leader) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team leader user not found');
  }

  if (
    !leader.organizationId ||
    String(leader.organizationId) !== String(organizationId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot assign a team leader from another organization'
    );
  }

  if (!leader.branchId || String(leader.branchId) !== String(branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Team leader must belong to the same branch as the team'
    );
  }

  if (leader.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned team leader account must be active'
    );
  }

  if (leader.role !== ROLES.TEAM_LEADER) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned user must have the TEAM_LEADER role'
    );
  }

  return leader;
};

export const createTeam = async ({ actor, payload }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to create teams'
    );
  }

  const organizationId = ensureActorOrg(actor);

  let resolvedBranchId = payload.branchId;
  if (actor.role === ROLES.BRANCH_ADMIN || actor.role === ROLES.BRANCH_MANAGER) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch supervisor is not assigned to an active branch'
      );
    }
    if (
      resolvedBranchId &&
      String(resolvedBranchId) !== String(actor.branchId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch Managers can only create teams in their assigned branch'
      );
    }
    resolvedBranchId = actor.branchId;
  } else if (!resolvedBranchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'branchId is required when creating a team'
    );
  }

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  if (organization.status !== ORGANIZATION_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot create teams in an inactive or suspended organization'
    );
  }

  const branch = await Branch.findById(resolvedBranchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }
  if (String(branch.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: branch belongs to another organization'
    );
  }
  if (branch.status !== BRANCH_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot create a team under an inactive branch'
    );
  }

  const [existingCode, totalTeams] = await Promise.all([
    Team.exists({
      organizationId,
      branchId: resolvedBranchId,
      code: payload.code,
    }),
    Team.countDocuments({ organizationId }),
  ]);

  if (existingCode) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Team with code '${payload.code}' already exists in this branch`
    );
  }

  const maxTeams = organization.limits?.maxTeams;
  if (maxTeams && totalTeams >= maxTeams) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Organization team limit (${maxTeams}) has been reached`
    );
  }

  if (payload.teamLeaderId) {
    await validateTeamLeaderCandidate(
      payload.teamLeaderId,
      organizationId,
      resolvedBranchId
    );
  }

  const created = await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    const [team] = await Team.create(
      [
        {
          organizationId,
          branchId: resolvedBranchId,
          name: payload.name,
          code: payload.code,
          description: payload.description || null,
          teamLeaderId: payload.teamLeaderId || null,
          capacity: payload.capacity || {},
          workingDays: payload.workingDays || branch.workingDays,
          workingHours: payload.workingHours || branch.workingHours,
          leadDistribution: payload.leadDistribution || {},
          createdBy: actor._id,
          updatedBy: actor._id,
        },
      ],
      sessionOpts
    );

    if (payload.teamLeaderId) {
      await User.findByIdAndUpdate(
        payload.teamLeaderId,
        { teamId: team._id },
        sessionOpts
      );
    }

    return team;
  });

  return Team.findById(created._id).populate(
    'teamLeaderId',
    LEADER_PUBLIC_FIELDS
  );
};

export const listTeams = async ({ actor, query }) => {
  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId };

  if (actor.role === ROLES.SUPER_ADMIN) {
    if (query.branchId) {
      filter.branchId = query.branchId;
    }
  } else {
    if (!actor.branchId) {
      return {
        teams: [],
        meta: buildPaginationMeta({ total: 0, page, limit }),
      };
    }

    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch team listing is forbidden'
      );
    }

    filter.branchId = actor.branchId;

    if (actor.role === ROLES.TEAM_LEADER) {
      const ownConditions = [{ teamLeaderId: actor._id }];
      if (actor.teamId) {
        ownConditions.push({ _id: actor.teamId });
      }
      filter.$or = ownConditions;
    } else if (
      actor.role === ROLES.TELECALLER ||
      actor.role === ROLES.EMPLOYEE
    ) {
      if (!actor.teamId) {
        return {
          teams: [],
          meta: buildPaginationMeta({ total: 0, page, limit }),
        };
      }
      filter._id = actor.teamId;
    }
  }

  if (query.status) {
    filter.status = query.status;
  }
  if (query.teamLeaderId) {
    filter.teamLeaderId = query.teamLeaderId;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    const searchOr = [{ name: regex }, { code: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [teams, total] = await Promise.all([
    Team.find(filter)
      .populate('teamLeaderId', LEADER_PUBLIC_FIELDS)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Team.countDocuments(filter),
  ]);

  return {
    teams,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getTeamById = async ({ actor, teamId }) => {
  const team = await Team.findById(teamId).populate(
    'teamLeaderId',
    LEADER_PUBLIC_FIELDS
  );
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);
  return team;
};

export const updateTeam = async ({ actor, teamId, payload }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to update team details'
    );
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  if (payload.code && payload.code !== team.code) {
    const duplicate = await Team.exists({
      organizationId: team.organizationId,
      branchId: team.branchId,
      code: payload.code,
      _id: { $ne: team._id },
    });
    if (duplicate) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Team with code '${payload.code}' already exists in this branch`
      );
    }
    team.code = payload.code;
  }

  if (payload.capacity?.maxMembers !== undefined) {
    const currentMemberCount = await User.countDocuments({
      organizationId: team.organizationId,
      teamId: team._id,
    });
    if (payload.capacity.maxMembers < currentMemberCount) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Cannot set maxMembers (${payload.capacity.maxMembers}) below current member count (${currentMemberCount})`
      );
    }
  }

  if (payload.name !== undefined) team.name = payload.name;
  if (payload.description !== undefined) team.description = payload.description;
  if (payload.workingDays !== undefined) team.workingDays = payload.workingDays;
  if (payload.capacity !== undefined) {
    team.capacity = mergeSubdocument(team.capacity, payload.capacity);
  }
  if (payload.workingHours !== undefined) {
    team.workingHours = mergeSubdocument(
      team.workingHours,
      payload.workingHours
    );
  }
  if (payload.leadDistribution !== undefined) {
    team.leadDistribution = mergeSubdocument(
      team.leadDistribution,
      payload.leadDistribution
    );
  }

  team.updatedBy = actor._id;
  await team.save();

  return Team.findById(team._id).populate('teamLeaderId', LEADER_PUBLIC_FIELDS);
};

export const updateTeamStatus = async ({ actor, teamId, status }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to update team status'
    );
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  team.status = status;
  team.updatedBy = actor._id;
  await team.save();

  return Team.findById(team._id).populate('teamLeaderId', LEADER_PUBLIC_FIELDS);
};

export const assignTeamLeader = async ({ actor, teamId, teamLeaderId }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to assign team leader'
    );
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  if (teamLeaderId) {
    await validateTeamLeaderCandidate(
      teamLeaderId,
      team.organizationId,
      team.branchId
    );
  }

  await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    team.teamLeaderId = teamLeaderId || null;
    team.updatedBy = actor._id;
    await team.save(sessionOpts);

    if (teamLeaderId) {
      await User.findByIdAndUpdate(
        teamLeaderId,
        { teamId: team._id },
        sessionOpts
      );
    }
  });

  return Team.findById(team._id).populate('teamLeaderId', LEADER_PUBLIC_FIELDS);
};

export const addTeamMember = async ({
  actor,
  teamId,
  employeeId,
  allowReassign = false,
}) => {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team, { requireManagerial: true });

  if (team.status !== TEAM_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot add members to an inactive team'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  if (
    !employee.organizationId ||
    String(employee.organizationId) !== String(team.organizationId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot add an employee from another organization'
    );
  }

  if (!employee.branchId || String(employee.branchId) !== String(team.branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Employee must belong to the same branch as the team'
    );
  }

  if (employee.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot add an inactive or suspended employee to a team'
    );
  }

  if (
    employee.role === ROLES.SUPER_ADMIN ||
    employee.role === ROLES.BRANCH_ADMIN ||
    employee.role === ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `${employee.role} accounts cannot be added as ordinary team members`
    );
  }

  if (employee.teamId && String(employee.teamId) === String(team._id)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Employee is already a member of this team'
    );
  }

  if (employee.teamId && !allowReassign) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Employee is already assigned to another team. Set allowReassign=true to transfer.'
    );
  }

  const currentMemberCount = await User.countDocuments({
    organizationId: team.organizationId,
    teamId: team._id,
  });
  const maxMembers = team.capacity?.maxMembers || 20;
  if (currentMemberCount >= maxMembers) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Team member capacity (${maxMembers}) has been reached`
    );
  }

  employee.teamId = team._id;
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const removeTeamMember = async ({ actor, teamId, employeeId }) => {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team, { requireManagerial: true });

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  if (String(employee.organizationId) !== String(team.organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization employee access is forbidden'
    );
  }

  if (!employee.teamId || String(employee.teamId) !== String(team._id)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Employee is not a member of this team'
    );
  }

  if (
    team.teamLeaderId &&
    String(team.teamLeaderId) === String(employee._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Unassign this user as team leader before removing them from the team'
    );
  }

  employee.teamId = null;
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const getTeamMembers = async ({ actor, teamId, query }) => {
  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  const { page, limit, skip } = parsePagination(query);
  const filter = {
    organizationId: team.organizationId,
    teamId: team._id,
  };

  const [members, total] = await Promise.all([
    User.find(filter).sort({ fullName: 1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    members: members.map(sanitizeUser),
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

const countTeamRecordsIfModelExists = async (modelName, filter) => {
  const model = mongoose.models[modelName];
  if (!model) {
    return 0;
  }
  return model.countDocuments(filter);
};

export const getTeamAnalytics = async ({ actor, teamId }) => {
  const team = await Team.findById(teamId).populate(
    'teamLeaderId',
    LEADER_PUBLIC_FIELDS
  );
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  const orgObjectId = new mongoose.Types.ObjectId(team.organizationId);
  const teamObjectId = new mongoose.Types.ObjectId(team._id);

  const [memberAgg, memberIds] = await Promise.all([
    User.aggregate([
      { $match: { organizationId: orgObjectId, teamId: teamObjectId } },
      {
        $group: {
          _id: null,
          totalMembers: { $sum: 1 },
          activeMembers: {
            $sum: {
              $cond: [{ $eq: ['$status', ACCOUNT_STATUS.ACTIVE] }, 1, 0],
            },
          },
          availableForLeadsCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', ACCOUNT_STATUS.ACTIVE] },
                    { $eq: ['$isAvailableForLeads', true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          totalActiveLeads: { $sum: '$activeLeadCount' },
          totalLeadCapacity: { $sum: '$maxLeadCapacity' },
        },
      },
    ]),
    User.find({ organizationId: orgObjectId, teamId: teamObjectId }).distinct(
      '_id'
    ),
  ]);

  const summary = memberAgg[0] || {
    totalMembers: 0,
    activeMembers: 0,
    availableForLeadsCount: 0,
    totalActiveLeads: 0,
    totalLeadCapacity: 0,
  };

  const [leadCount, callCount, completedCallCount] = await Promise.all([
    countTeamRecordsIfModelExists('Lead', {
      organizationId: orgObjectId,
      assignedTo: { $in: memberIds },
    }),
    countTeamRecordsIfModelExists('Call', {
      organizationId: orgObjectId,
      callerId: { $in: memberIds },
    }),
    countTeamRecordsIfModelExists('Call', {
      organizationId: orgObjectId,
      callerId: { $in: memberIds },
      status: 'COMPLETED',
    }),
  ]);

  return {
    team: {
      id: team._id.toString(),
      name: team.name,
      code: team.code,
      status: team.status,
      branchId: team.branchId.toString(),
      teamLeader: team.teamLeaderId || null,
      capacity: team.capacity,
      leadDistribution: team.leadDistribution,
    },
    workload: {
      ...summary,
      memberCapacityLimit: team.capacity?.maxMembers || 20,
      memberUtilizationPercent:
        team.capacity?.maxMembers > 0
          ? Number(
              ((summary.totalMembers / team.capacity.maxMembers) * 100).toFixed(
                2
              )
            )
          : 0,
    },
    performance: {
      assignedLeads: leadCount,
      totalCalls: callCount,
      completedCalls: completedCallCount,
    },
  };
};

export const deleteTeam = async ({ actor, teamId }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to delete teams'
    );
  }

  const team = await Team.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Team not found');
  }

  ensureTeamAccess(actor, team);

  for (const [modelName, model] of Object.entries(mongoose.models)) {
    if (modelName === 'Team') {
      continue;
    }
    if (model.schema.path('teamId')) {
      const hasRecords = await model.exists({
        organizationId: team.organizationId,
        teamId: team._id,
      });
      if (hasRecords) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `Cannot permanently delete team with existing ${modelName} records. Deactivate the team instead.`
        );
      }
    }
  }

  await Team.deleteOne({ _id: team._id });
};
