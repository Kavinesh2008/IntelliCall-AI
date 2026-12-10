import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { Organization } from '../models/Organization.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { withTransactionIfSupported } from '../utils/dbTransaction.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';
import { sanitizeUser, signAccessToken } from './auth.service.js';

const ensureSuperAdminOrgAccess = (actor, organizationId) => {
  if (!actor || actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can manage organizations'
    );
  }

  if (
    !actor.organizationId ||
    String(actor.organizationId) !== String(organizationId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization access is forbidden'
    );
  }
};

const mergeSubdocument = (current, updates) => ({
  ...(current?.toObject ? current.toObject() : current || {}),
  ...updates,
});

export const createOrganization = async ({ actor, payload }) => {
  if (!actor || actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can create an organization'
    );
  }

  if (actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Super Admin account is already linked to an organization'
    );
  }

  const existingCode = await Organization.exists({ code: payload.code });
  if (existingCode) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Organization with code '${payload.code}' already exists`
    );
  }

  const { organization, updatedUser } = await withTransactionIfSupported(
    async (session) => {
      const sessionOpts = session ? { session } : {};
      const [createdOrg] = await Organization.create(
        [
          {
            ...payload,
            website: payload.website || null,
            createdBy: actor._id,
            updatedBy: actor._id,
          },
        ],
        sessionOpts
      );

      const linkedUser = await User.findByIdAndUpdate(
        actor._id,
        { organizationId: createdOrg._id },
        { new: true, ...sessionOpts }
      );

      return { organization: createdOrg, updatedUser: linkedUser };
    }
  );

  const accessToken = signAccessToken(updatedUser);

  return {
    organization,
    user: sanitizeUser(updatedUser),
    accessToken,
  };
};

export const listOrganizations = async ({ actor, query }) => {
  const { page, limit, skip } = parsePagination(query);

  if (!actor.organizationId) {
    return {
      organizations: [],
      meta: buildPaginationMeta({ total: 0, page, limit }),
    };
  }

  const filter = {
    _id: actor.organizationId,
  };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.industry) {
    filter.industry = query.industry;
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { name: regex },
      { code: regex },
      { contactEmail: regex },
      { industry: regex },
    ];
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [organizations, total] = await Promise.all([
    Organization.find(filter)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Organization.countDocuments(filter),
  ]);

  return {
    organizations,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getCurrentOrganization = async ({ actor }) => {
  if (!actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'No organization is linked to your account yet'
    );
  }

  const organization = await Organization.findById(actor.organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  return organization;
};

export const getOrganizationById = async ({ actor, organizationId }) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  return organization;
};

export const updateOrganization = async ({ actor, organizationId, payload }) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  if (payload.code && payload.code !== organization.code) {
    const duplicateCode = await Organization.exists({
      code: payload.code,
      _id: { $ne: organization._id },
    });
    if (duplicateCode) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Organization with code '${payload.code}' already exists`
      );
    }
  }

  if (payload.name !== undefined) organization.name = payload.name;
  if (payload.code !== undefined) organization.code = payload.code;
  if (payload.industry !== undefined) organization.industry = payload.industry;
  if (payload.contactEmail !== undefined) {
    organization.contactEmail = payload.contactEmail;
  }
  if (payload.contactPhone !== undefined) {
    organization.contactPhone = payload.contactPhone;
  }
  if (payload.website !== undefined) {
    organization.website = payload.website || null;
  }
  if (payload.address !== undefined) {
    organization.address = mergeSubdocument(
      organization.address,
      payload.address
    );
  }
  if (payload.subscription !== undefined) {
    organization.subscription = mergeSubdocument(
      organization.subscription,
      payload.subscription
    );
  }
  if (payload.limits !== undefined) {
    organization.limits = mergeSubdocument(organization.limits, payload.limits);
  }

  organization.updatedBy = actor._id;
  await organization.save();

  return organization;
};

export const updateOrganizationSettings = async ({
  actor,
  organizationId,
  settings,
}) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  const currentSettings = organization.settings?.toObject
    ? organization.settings.toObject()
    : organization.settings || {};

  const mergedWorkingHours = settings.workingHours
    ? {
        ...(currentSettings.workingHours || {}),
        ...settings.workingHours,
      }
    : currentSettings.workingHours;

  organization.settings = {
    ...currentSettings,
    ...settings,
    ...(mergedWorkingHours ? { workingHours: mergedWorkingHours } : {}),
  };
  organization.updatedBy = actor._id;
  await organization.save();

  return organization;
};

export const updateOrganizationStatus = async ({
  actor,
  organizationId,
  status,
}) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  organization.status = status;
  organization.updatedBy = actor._id;
  await organization.save();

  return organization;
};

const countIfModelExists = async (modelName, organizationId) => {
  const model = mongoose.models[modelName];
  if (!model) {
    return 0;
  }
  return model.countDocuments({ organizationId });
};

export const getOrganizationAnalytics = async ({ actor, organizationId }) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  const orgObjectId = new mongoose.Types.ObjectId(organizationId);

  const [userStats, branchCount, teamCount, customerCount, leadCount, callCount] =
    await Promise.all([
      User.aggregate([
        { $match: { organizationId: orgObjectId } },
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            activeUsers: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.ACTIVE] }, 1, 0],
              },
            },
            inactiveUsers: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.INACTIVE] }, 1, 0],
              },
            },
            suspendedUsers: {
              $sum: {
                $cond: [{ $eq: ['$status', ACCOUNT_STATUS.SUSPENDED] }, 1, 0],
              },
            },
          },
        },
      ]),
      countIfModelExists('Branch', orgObjectId),
      countIfModelExists('Team', orgObjectId),
      countIfModelExists('Customer', orgObjectId),
      countIfModelExists('Lead', orgObjectId),
      countIfModelExists('Call', orgObjectId),
    ]);

  const roleBreakdownRaw = await User.aggregate([
    { $match: { organizationId: orgObjectId } },
    { $group: { _id: '$role', count: { $sum: 1 } } },
  ]);

  const usersByRole = roleBreakdownRaw.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});

  const userSummary = userStats[0] || {
    totalUsers: 0,
    activeUsers: 0,
    inactiveUsers: 0,
    suspendedUsers: 0,
  };

  return {
    organization: {
      id: organization._id.toString(),
      name: organization.name,
      code: organization.code,
      status: organization.status,
      subscription: organization.subscription,
      limits: organization.limits,
    },
    counts: {
      totalUsers: userSummary.totalUsers,
      activeUsers: userSummary.activeUsers,
      inactiveUsers: userSummary.inactiveUsers,
      suspendedUsers: userSummary.suspendedUsers,
      usersByRole,
      branches: branchCount,
      teams: teamCount,
      customers: customerCount,
      leads: leadCount,
      calls: callCount,
    },
    utilization: {
      employeesUsed: userSummary.totalUsers,
      employeesLimit: organization.limits?.maxEmployees || null,
      branchesUsed: branchCount,
      branchesLimit: organization.limits?.maxBranches || null,
      teamsUsed: teamCount,
      teamsLimit: organization.limits?.maxTeams || null,
    },
  };
};

export const deleteOrganization = async ({ actor, organizationId }) => {
  ensureSuperAdminOrgAccess(actor, organizationId);

  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }

  for (const [modelName, model] of Object.entries(mongoose.models)) {
    if (modelName === 'Organization') {
      continue;
    }
    if (model.schema.path('organizationId')) {
      const hasRecords = await model.exists({ organizationId });
      if (hasRecords) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `Cannot permanently delete organization with existing ${modelName} records. Deactivate the organization instead.`
        );
      }
    }
  }

  await Organization.deleteOne({ _id: organizationId });
};
