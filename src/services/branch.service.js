import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ROLES } from '../constants/roles.js';
import { Branch } from '../models/Branch.model.js';
import { Organization } from '../models/Organization.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransactionIfSupported } from '../utils/dbTransaction.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';

const MANAGER_PUBLIC_FIELDS = 'fullName email phone role status';

const mergeSubdocument = (current, updates) => ({
  ...(current?.toObject ? current.toObject() : current || {}),
  ...updates,
});

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access branches'
    );
  }
  return actor.organizationId;
};

const ensureBranchAccess = (actor, branch) => {
  const actorOrgId = ensureActorOrg(actor);
  if (String(branch.organizationId) !== String(actorOrgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization branch access is forbidden'
    );
  }

  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (!actor.branchId || String(actor.branchId) !== String(branch._id)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch access is forbidden'
      );
    }
  }
};

const validateManagerCandidate = async (managerId, organizationId) => {
  const manager = await User.findById(managerId);
  if (!manager) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Manager user not found');
  }

  if (
    !manager.organizationId ||
    String(manager.organizationId) !== String(organizationId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot assign a branch manager from another organization'
    );
  }

  if (manager.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned branch manager account must be active'
    );
  }

  if (manager.role !== ROLES.BRANCH_MANAGER) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned user must have the BRANCH_MANAGER role'
    );
  }

  return manager;
};

export const createBranch = async ({ actor, payload }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can create branches'
    );
  }

  const organizationId = ensureActorOrg(actor);
  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  if (organization.status !== ORGANIZATION_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot create branches for an inactive or suspended organization'
    );
  }

  const [existingCode, currentBranchCount] = await Promise.all([
    Branch.exists({ organizationId, code: payload.code }),
    Branch.countDocuments({ organizationId }),
  ]);

  if (existingCode) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Branch with code '${payload.code}' already exists in this organization`
    );
  }

  const maxBranches = organization.limits?.maxBranches;
  if (maxBranches && currentBranchCount >= maxBranches) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Organization branch limit (${maxBranches}) has been reached`
    );
  }

  if (payload.managerId) {
    await validateManagerCandidate(payload.managerId, organizationId);
  }

  const orgSettings = organization.settings || {};
  const branch = await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    const [createdBranch] = await Branch.create(
      [
        {
          organizationId,
          name: payload.name,
          code: payload.code,
          email: payload.email || null,
          phone: payload.phone,
          address: payload.address || {},
          managerId: payload.managerId || null,
          timezone: payload.timezone || orgSettings.defaultTimezone || 'Asia/Kolkata',
          workingDays:
            payload.workingDays ||
            orgSettings.workingDays || ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
          workingHours: payload.workingHours || orgSettings.workingHours || {},
          settings: {
            callRecordingEnabled:
              payload.settings?.callRecordingEnabled ??
              orgSettings.callRecordingEnabled ??
              false,
            allowAutoLeadAssignment:
              payload.settings?.allowAutoLeadAssignment ??
              orgSettings.allowAutoLeadAssignment ??
              true,
            maxLeadsPerTelecaller:
              payload.settings?.maxLeadsPerTelecaller ??
              orgSettings.defaultMaxLeadsPerTelecaller ??
              50,
          },
          createdBy: actor._id,
          updatedBy: actor._id,
        },
      ],
      sessionOpts
    );

    if (payload.managerId) {
      await User.findByIdAndUpdate(
        payload.managerId,
        { branchId: createdBranch._id },
        sessionOpts
      );
    }

    return createdBranch;
  });

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

export const listBranches = async ({ actor, query }) => {
  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);

  if (actor.role !== ROLES.SUPER_ADMIN && !actor.branchId) {
    return {
      branches: [],
      meta: buildPaginationMeta({ total: 0, page, limit }),
    };
  }

  const filter = {
    organizationId,
  };

  if (actor.role !== ROLES.SUPER_ADMIN) {
    filter._id = actor.branchId;
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.city) {
    filter['address.city'] = new RegExp(`^${escapeRegex(query.city)}$`, 'i');
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { name: regex },
      { code: regex },
      { email: regex },
      { phone: regex },
      { 'address.city': regex },
    ];
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [branches, total] = await Promise.all([
    Branch.find(filter)
      .populate('managerId', MANAGER_PUBLIC_FIELDS)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Branch.countDocuments(filter),
  ]);

  return {
    branches,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getBranchById = async ({ actor, branchId }) => {
  const branch = await Branch.findById(branchId).populate(
    'managerId',
    MANAGER_PUBLIC_FIELDS
  );
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);
  return branch;
};

export const updateBranch = async ({ actor, branchId, payload }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can update branch details'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  if (payload.code && payload.code !== branch.code) {
    const duplicate = await Branch.exists({
      organizationId: branch.organizationId,
      code: payload.code,
      _id: { $ne: branch._id },
    });
    if (duplicate) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Branch with code '${payload.code}' already exists in this organization`
      );
    }
  }

  if (payload.name !== undefined) branch.name = payload.name;
  if (payload.code !== undefined) branch.code = payload.code;
  if (payload.email !== undefined) branch.email = payload.email || null;
  if (payload.phone !== undefined) branch.phone = payload.phone;
  if (payload.timezone !== undefined) branch.timezone = payload.timezone;
  if (payload.workingDays !== undefined) branch.workingDays = payload.workingDays;
  if (payload.address !== undefined) {
    branch.address = mergeSubdocument(branch.address, payload.address);
  }
  if (payload.workingHours !== undefined) {
    branch.workingHours = mergeSubdocument(
      branch.workingHours,
      payload.workingHours
    );
  }
  if (payload.settings !== undefined) {
    branch.settings = mergeSubdocument(branch.settings, payload.settings);
  }

  branch.updatedBy = actor._id;
  await branch.save();

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

export const updateBranchSettings = async ({ actor, branchId, payload }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to update branch settings'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  if (payload.timezone !== undefined) branch.timezone = payload.timezone;
  if (payload.workingDays !== undefined) branch.workingDays = payload.workingDays;
  if (payload.workingHours !== undefined) {
    branch.workingHours = mergeSubdocument(
      branch.workingHours,
      payload.workingHours
    );
  }
  if (payload.settings !== undefined) {
    branch.settings = mergeSubdocument(branch.settings, payload.settings);
  }

  branch.updatedBy = actor._id;
  await branch.save();

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

export const updateBranchStatus = async ({ actor, branchId, status }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can change branch status'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  branch.status = status;
  branch.updatedBy = actor._id;
  await branch.save();

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

export const assignBranchManager = async ({ actor, branchId, managerId }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can assign branch managers'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  if (managerId) {
    await validateManagerCandidate(managerId, branch.organizationId);
  }

  await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    branch.managerId = managerId || null;
    branch.updatedBy = actor._id;
    await branch.save(sessionOpts);

    if (managerId) {
      await User.findByIdAndUpdate(
        managerId,
        { branchId: branch._id },
        sessionOpts
      );
    }
  });

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

export const assignBranchAdmin = async ({ actor, branchId, adminId }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can assign branch administrators'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  if (adminId) {
    const adminUser = await User.findById(adminId);
    if (!adminUser) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch Admin user not found');
    }
    if (
      !adminUser.organizationId ||
      String(adminUser.organizationId) !== String(branch.organizationId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Cannot assign a branch administrator from another organization'
      );
    }
    if (adminUser.status !== ACCOUNT_STATUS.ACTIVE) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Assigned branch administrator account must be active'
      );
    }
    if (adminUser.role !== ROLES.BRANCH_ADMIN) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Assigned user must have the BRANCH_ADMIN role'
      );
    }
  }

  await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    branch.adminId = adminId || null;
    branch.updatedBy = actor._id;
    await branch.save(sessionOpts);

    if (adminId) {
      await User.findByIdAndUpdate(
        adminId,
        { branchId: branch._id },
        sessionOpts
      );
    }
  });

  return Branch.findById(branch._id)
    .populate('managerId', MANAGER_PUBLIC_FIELDS)
    .populate('adminId', MANAGER_PUBLIC_FIELDS);
};

const countBranchRecordsIfModelExists = async (
  modelName,
  organizationId,
  branchId
) => {
  const model = mongoose.models[modelName];
  if (!model || !model.schema.path('branchId')) {
    return 0;
  }
  return model.countDocuments({ organizationId, branchId });
};

export const getBranchOverview = async ({ actor, branchId }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to view branch overview'
    );
  }

  const branch = await Branch.findById(branchId).populate(
    'managerId',
    MANAGER_PUBLIC_FIELDS
  );
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  const orgObjectId = new mongoose.Types.ObjectId(branch.organizationId);
  const branchObjectId = new mongoose.Types.ObjectId(branch._id);

  const [userSummaryRaw, roleBreakdownRaw, teamCount, customerCount, leadCount, callCount] =
    await Promise.all([
      User.aggregate([
        { $match: { organizationId: orgObjectId, branchId: branchObjectId } },
        {
          $group: {
            _id: null,
            totalEmployees: { $sum: 1 },
            activeEmployees: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.ACTIVE] }, 1, 0],
              },
            },
            inactiveEmployees: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.INACTIVE] }, 1, 0],
              },
            },
            suspendedEmployees: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.SUSPENDED] }, 1, 0],
              },
            },
          },
        },
      ]),
      User.aggregate([
        { $match: { organizationId: orgObjectId, branchId: branchObjectId } },
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      countBranchRecordsIfModelExists('Team', orgObjectId, branchObjectId),
      countBranchRecordsIfModelExists('Customer', orgObjectId, branchObjectId),
      countBranchRecordsIfModelExists('Lead', orgObjectId, branchObjectId),
      countBranchRecordsIfModelExists('Call', orgObjectId, branchObjectId),
    ]);

  const userSummary = userSummaryRaw[0] || {
    totalEmployees: 0,
    activeEmployees: 0,
    inactiveEmployees: 0,
    suspendedEmployees: 0,
  };

  const usersByRole = roleBreakdownRaw.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});

  return {
    branch: {
      id: branch._id.toString(),
      name: branch.name,
      code: branch.code,
      status: branch.status,
      timezone: branch.timezone,
      manager: branch.managerId || null,
    },
    counts: {
      ...userSummary,
      usersByRole,
      teams: teamCount,
      customers: customerCount,
      leads: leadCount,
      calls: callCount,
    },
  };
};

export const deleteBranch = async ({ actor, branchId }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can delete branches'
    );
  }

  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }

  ensureBranchAccess(actor, branch);

  for (const [modelName, model] of Object.entries(mongoose.models)) {
    if (modelName === 'Branch') {
      continue;
    }
    if (model.schema.path('branchId')) {
      const hasRecords = await model.exists({
        organizationId: branch.organizationId,
        branchId: branch._id,
      });
      if (hasRecords) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `Cannot permanently delete branch with existing ${modelName} records. Deactivate the branch instead.`
        );
      }
    }
  }

  await Branch.deleteOne({ _id: branch._id });
};
