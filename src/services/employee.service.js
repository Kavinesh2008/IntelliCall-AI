import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { BRANCH_STATUS } from '../constants/branch.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ACCOUNT_CREATION_MATRIX, canCreateRole, ROLES } from '../constants/roles.js';
import { env } from '../config/env.js';
import { emailProvider } from '../integrations/email/EmailProvider.js';
import { Branch } from '../models/Branch.model.js';
import { Organization } from '../models/Organization.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';
import { hashOpaqueToken, sanitizeUser } from './auth.service.js';

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to manage employees'
    );
  }
  return actor.organizationId;
};

const generateEmployeeCode = () =>
  `EMP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

const ensureTargetAccess = (actor, targetUser, { allowSelfOnlyForBasic = false } = {}) => {
  const actorOrgId = ensureActorOrg(actor);

  if (
    !targetUser.organizationId ||
    String(targetUser.organizationId) !== String(actorOrgId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization employee access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (
    actor.role === ROLES.BRANCH_ADMIN ||
    actor.role === ROLES.BRANCH_MANAGER ||
    actor.role === ROLES.TEAM_LEADER
  ) {
    if (
      !actor.branchId ||
      !targetUser.branchId ||
      String(actor.branchId) !== String(targetUser.branchId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch employee access is forbidden'
      );
    }

    if (
      actor.role === ROLES.TEAM_LEADER &&
      actor.teamId &&
      (!targetUser.teamId || String(actor.teamId) !== String(targetUser.teamId))
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: team leaders can only access employees in their own team'
      );
    }
    return;
  }

  if (allowSelfOnlyForBasic && String(actor._id) === String(targetUser._id)) {
    return;
  }

  throw new ApiError(
    HTTP_STATUS.FORBIDDEN,
    'You do not have permission to access this employee record'
  );
};

const validateActiveBranchInOrg = async (branchId, organizationId) => {
  const branch = await Branch.findById(branchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Target branch not found');
  }

  if (String(branch.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cannot assign employee to a branch from another organization'
    );
  }

  if (branch.status !== BRANCH_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign employee to an inactive branch'
    );
  }

  return branch;
};

const validateTeamIfRegistered = async (teamId, organizationId, branchId) => {
  const TeamModel = mongoose.models.Team;
  if (!TeamModel) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Team management module is not active yet; omit teamId or set null'
    );
  }

  const team = await TeamModel.findById(teamId);
  if (!team) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Target team not found');
  }

  if (String(team.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cannot assign employee to a team from another organization'
    );
  }

  if (branchId && String(team.branchId) !== String(branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Team does not belong to the employee’s assigned branch'
    );
  }

  if (team.status !== 'ACTIVE') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign employee to an inactive team'
    );
  }

  return team;
};

export const createEmployee = async ({ actor, payload }) => {
  const allowedTargets = ACCOUNT_CREATION_MATRIX[actor.role] || [];
  if (allowedTargets.length === 0) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Role ${actor.role} is not permitted to create user accounts`
    );
  }

  if (!canCreateRole(actor.role, payload.role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Role ${actor.role} can only create [${allowedTargets.join(', ')}] accounts, not ${payload.role}`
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
      'Cannot create accounts in an inactive or suspended organization'
    );
  }

  // Derive & strictly validate branchId
  let resolvedBranchId = payload.branchId || null;
  if (actor.role === ROLES.BRANCH_ADMIN || actor.role === ROLES.TEAM_LEADER) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        `${actor.role} must be assigned to a branch before creating accounts`
      );
    }
    if (
      resolvedBranchId &&
      String(resolvedBranchId) !== String(actor.branchId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot create accounts outside your assigned branch'
      );
    }
    resolvedBranchId = actor.branchId;
  }

  if (!resolvedBranchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `branchId is required when creating a ${payload.role} account`
    );
  }
  await validateActiveBranchInOrg(resolvedBranchId, organizationId);

  // Derive & strictly validate teamId
  let resolvedTeamId = payload.teamId || null;
  if (actor.role === ROLES.TEAM_LEADER) {
    if (!actor.teamId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Team Leader must be assigned to a team before creating Telecaller or Employee accounts'
      );
    }
    if (resolvedTeamId && String(resolvedTeamId) !== String(actor.teamId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: Team Leaders can only create accounts in their own assigned team'
      );
    }
    resolvedTeamId = actor.teamId;
  }

  if (resolvedTeamId) {
    await validateTeamIfRegistered(
      resolvedTeamId,
      organizationId,
      resolvedBranchId
    );
  }

  const currentEmployeeCount = await User.countDocuments({ organizationId });
  const maxEmployees = organization.limits?.maxEmployees;
  if (maxEmployees && currentEmployeeCount >= maxEmployees) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Organization employee limit (${maxEmployees}) has been reached`
    );
  }

  const existingEmail = await User.exists({ email: payload.email });
  if (existingEmail) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'An employee with this email already exists'
    );
  }

  if (payload.username) {
    const existingUsername = await User.exists({
      username: payload.username.toLowerCase(),
    });
    if (existingUsername) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'An account with this username already exists'
      );
    }
  }

  const employeeCode = payload.employeeId || generateEmployeeCode();
  const existingCode = await User.exists({
    organizationId,
    employeeId: employeeCode,
  });
  if (existingCode) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Employee ID '${employeeCode}' already exists in this organization`
    );
  }

  if (payload.extensionNumber) {
    const existingExt = await User.exists({
      organizationId,
      extensionNumber: payload.extensionNumber,
    });
    if (existingExt) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Extension '${payload.extensionNumber}' is already assigned in this organization`
      );
    }
  }

  const isInviteFlow = !payload.password;
  let passwordHash = null;
  let rawInviteToken = null;
  let invitationTokenHash = null;
  let invitationExpiresAt = null;

  if (isInviteFlow) {
    rawInviteToken = crypto.randomBytes(32).toString('hex');
    invitationTokenHash = hashOpaqueToken(rawInviteToken);
    invitationExpiresAt = new Date(
      Date.now() + (env.invitationExpiresHours || 48) * 60 * 60 * 1000
    );
  } else {
    passwordHash = await User.hashPassword(payload.password);
  }

  const employee = await User.create({
    employeeId: employeeCode,
    fullName: payload.fullName,
    ...(payload.username ? { username: payload.username.toLowerCase() } : {}),
    email: payload.email,
    passwordHash,
    emailVerified: !isInviteFlow,
    invitationStatus: isInviteFlow ? 'PENDING' : 'ACCEPTED',
    invitationTokenHash,
    invitationExpiresAt,
    invitationSentAt: isInviteFlow ? new Date() : null,
    invitationAcceptedAt: isInviteFlow ? null : new Date(),
    phone: payload.phone || null,
    role: payload.role,
    organizationId,
    branchId: resolvedBranchId,
    teamId: resolvedTeamId,
    extensionNumber: payload.extensionNumber || null,
    designation: payload.designation || null,
    joiningDate: payload.joiningDate || new Date(),
    canMakeCalls: payload.canMakeCalls ?? (payload.role === ROLES.TELECALLER),
    maxLeadCapacity: payload.maxLeadCapacity ?? 50,
    isAvailableForLeads: payload.isAvailableForLeads ?? true,
    skills: payload.skills || [],
    languages: payload.languages || [],
    status: isInviteFlow
      ? ACCOUNT_STATUS.PENDING_INVITATION
      : payload.status || ACCOUNT_STATUS.ACTIVE,
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  if (payload.role === ROLES.BRANCH_ADMIN && resolvedBranchId) {
    await Branch.findByIdAndUpdate(resolvedBranchId, {
      $set: { adminId: employee._id, updatedBy: actor._id },
    }).catch(() => {});
  }

  if (payload.role === ROLES.TEAM_LEADER && resolvedTeamId && mongoose.models.Team) {
    await mongoose.models.Team.findByIdAndUpdate(resolvedTeamId, {
      $set: { teamLeaderId: employee._id, updatedBy: actor._id },
    }).catch(() => {});
  }

  let invitationDelivery = null;
  if (isInviteFlow && rawInviteToken) {
    const inviteUrl = `${env.frontendUrl.replace(/\/$/, '')}/accept-invitation?token=${rawInviteToken}`;
    const emailResult = await emailProvider.sendInvitationEmail({
      to: payload.email,
      fullName: payload.fullName,
      organizationName: organization.name,
      role: payload.role,
      inviteUrl,
      expiresAt: invitationExpiresAt,
    });
    invitationDelivery = {
      sent: Boolean(emailResult?.sent),
      provider: emailResult?.provider || 'DISABLED',
      reason: emailResult?.reason || null,
      expiresAt: invitationExpiresAt,
      ...(env.isProduction ? {} : { inviteUrl }),
    };
  }

  const sanitized = sanitizeUser(employee);
  return invitationDelivery
    ? { ...sanitized, invitationDelivery }
    : sanitized;
};

export const resendEmployeeInvitation = async ({ actor, employeeId }) => {
  const employee = await User.findById(employeeId).select(
    '+invitationTokenHash +invitationExpiresAt +passwordHash'
  );
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User account not found');
  }

  ensureTargetAccess(actor, employee);

  if (!canCreateRole(actor.role, employee.role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Role ${actor.role} is not permitted to resend invitations for ${employee.role} accounts`
    );
  }

  if (
    employee.invitationStatus === 'ACCEPTED' &&
    employee.status === ACCOUNT_STATUS.ACTIVE &&
    employee.passwordHash
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'This account is already active. Use password reset instead.'
    );
  }

  const organization = await Organization.findById(employee.organizationId)
    .select('name')
    .lean();

  const rawInviteToken = crypto.randomBytes(32).toString('hex');
  const invitationTokenHash = hashOpaqueToken(rawInviteToken);
  const invitationExpiresAt = new Date(
    Date.now() + (env.invitationExpiresHours || 48) * 60 * 60 * 1000
  );

  employee.invitationTokenHash = invitationTokenHash;
  employee.invitationExpiresAt = invitationExpiresAt;
  employee.invitationSentAt = new Date();
  employee.invitationStatus = 'PENDING';
  employee.status = ACCOUNT_STATUS.PENDING_INVITATION;
  employee.updatedBy = actor._id;
  await employee.save();

  const inviteUrl = `${env.frontendUrl.replace(/\/$/, '')}/accept-invitation?token=${rawInviteToken}`;
  const emailResult = await emailProvider.sendInvitationEmail({
    to: employee.email,
    fullName: employee.fullName,
    organizationName: organization?.name || 'IntelliCall AI',
    role: employee.role,
    inviteUrl,
    expiresAt: invitationExpiresAt,
  });

  const invitationDelivery = {
    sent: Boolean(emailResult?.sent),
    provider: emailResult?.provider || 'DISABLED',
    reason: emailResult?.reason || null,
    expiresAt: invitationExpiresAt,
    ...(env.isProduction ? {} : { inviteUrl }),
  };

  return {
    user: sanitizeUser(employee),
    invitationDelivery,
  };
};

export const listEmployees = async ({ actor, query }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to list employees'
    );
  }

  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId };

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
        'Access denied: cross-branch employee listing is forbidden'
      );
    }
    filter.branchId = actor.branchId;

    if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
      if (query.teamId && String(query.teamId) !== String(actor.teamId)) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: team leaders can only list employees in their own team'
        );
      }
      filter.teamId = actor.teamId;
    }
  } else if (query.branchId) {
    filter.branchId = query.branchId;
  }

  if (query.teamId && !(actor.role === ROLES.TEAM_LEADER && actor.teamId)) {
    filter.teamId = query.teamId;
  }
  if (query.role) {
    filter.role = query.role;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.workStatus) {
    filter.workStatus = query.workStatus;
  }
  if (query.isAvailableForLeads !== undefined) {
    filter.isAvailableForLeads = query.isAvailableForLeads;
  }
  if (query.skill) {
    filter.skills = query.skill;
  }
  if (query.language) {
    filter.languages = query.language;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { fullName: regex },
      { email: regex },
      { employeeId: regex },
      { phone: regex },
      { designation: regex },
    ];
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [employees, total] = await Promise.all([
    User.find(filter)
      .select('+invitationExpiresAt')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    employees: employees.map(sanitizeUser),
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getEmployeeById = async ({ actor, employeeId }) => {
  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee, { allowSelfOnlyForBasic: true });
  return sanitizeUser(employee);
};

export const updateEmployeeProfile = async ({ actor, employeeId, payload }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to update employee details'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);

  if (
    actor.role === ROLES.BRANCH_ADMIN &&
    (employee.role === ROLES.SUPER_ADMIN ||
      (employee.role === ROLES.BRANCH_ADMIN &&
        String(employee._id) !== String(actor._id)))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admins cannot modify Super Admin or peer Branch Admin profiles'
    );
  }

  if (
    actor.role === ROLES.BRANCH_MANAGER &&
    (employee.role === ROLES.SUPER_ADMIN ||
      employee.role === ROLES.BRANCH_ADMIN ||
      (employee.role === ROLES.BRANCH_MANAGER &&
        String(employee._id) !== String(actor._id)))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Managers cannot modify Super Admin, Branch Admin, or peer Branch Manager profiles'
    );
  }

  if (
    actor.role === ROLES.TEAM_LEADER &&
    employee.role !== ROLES.TELECALLER &&
    employee.role !== ROLES.EMPLOYEE &&
    String(employee._id) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Team Leaders can only modify Telecaller or Employee profiles in their own team'
    );
  }

  if (payload.canMakeCalls !== undefined && actor.role !== ROLES.TELECALLER && actor.role !== ROLES.EMPLOYEE) {
    employee.canMakeCalls = payload.canMakeCalls;
  }

  if (payload.employeeId && payload.employeeId !== employee.employeeId) {
    const dupCode = await User.exists({
      organizationId: employee.organizationId,
      employeeId: payload.employeeId,
      _id: { $ne: employee._id },
    });
    if (dupCode) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Employee ID '${payload.employeeId}' already exists in this organization`
      );
    }
    employee.employeeId = payload.employeeId;
  }

  if (payload.fullName !== undefined) employee.fullName = payload.fullName;
  if (payload.phone !== undefined) employee.phone = payload.phone;
  if (payload.designation !== undefined) {
    employee.designation = payload.designation;
  }
  if (payload.joiningDate !== undefined) {
    employee.joiningDate = payload.joiningDate;
  }
  if (payload.maxLeadCapacity !== undefined) {
    employee.maxLeadCapacity = payload.maxLeadCapacity;
  }
  if (payload.isAvailableForLeads !== undefined) {
    employee.isAvailableForLeads = payload.isAvailableForLeads;
  }
  if (payload.skills !== undefined) employee.skills = payload.skills;
  if (payload.languages !== undefined) employee.languages = payload.languages;

  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const assignEmployeeBranch = async ({ actor, employeeId, branchId }) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only Super Admin can reassign employee branches'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);
  await validateActiveBranchInOrg(branchId, employee.organizationId);

  if (String(employee.branchId || '') !== String(branchId)) {
    employee.branchId = branchId;
    employee.teamId = null;
  }
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const assignEmployeeTeam = async ({ actor, employeeId, teamId }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to assign employee teams'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);

  if (teamId) {
    await validateTeamIfRegistered(
      teamId,
      employee.organizationId,
      employee.branchId
    );
  }

  employee.teamId = teamId;
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const changeEmployeeRole = async ({ actor, employeeId, role }) => {
  if (String(actor._id) === String(employeeId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'You cannot change your own role'
    );
  }

  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to change employee roles'
    );
  }

  if (role === ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot promote an employee to SUPER_ADMIN via this endpoint'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);

  if (employee.role === ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot modify a SUPER_ADMIN role'
    );
  }

  if (actor.role === ROLES.BRANCH_ADMIN) {
    if (
      employee.role === ROLES.BRANCH_ADMIN ||
      !BRANCH_ADMIN_CREATABLE_ROLES.has(role)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch Admins can only assign BRANCH_MANAGER, TEAM_LEADER, TELECALLER, or EMPLOYEE roles within their branch'
      );
    }
  }

  if (actor.role === ROLES.BRANCH_MANAGER) {
    if (
      employee.role === ROLES.BRANCH_ADMIN ||
      employee.role === ROLES.BRANCH_MANAGER ||
      !BRANCH_MANAGER_CREATABLE_ROLES.has(role)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch Managers can only assign TEAM_LEADER, TELECALLER, or EMPLOYEE roles within their branch'
      );
    }
  }

  if (employee.role !== role) {
    employee.role = role;
    employee.tokenVersion += 1;
  }
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const updateEmployeeStatus = async ({ actor, employeeId, status }) => {
  if (String(actor._id) === String(employeeId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'You cannot change your own account status'
    );
  }

  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to update employee status'
    );
  }

  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);

  if (
    actor.role === ROLES.BRANCH_ADMIN &&
    (employee.role === ROLES.SUPER_ADMIN ||
      employee.role === ROLES.BRANCH_ADMIN)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admins cannot deactivate or suspend Super Admin or Branch Admin accounts'
    );
  }

  if (
    actor.role === ROLES.BRANCH_MANAGER &&
    (employee.role === ROLES.SUPER_ADMIN ||
      employee.role === ROLES.BRANCH_ADMIN ||
      employee.role === ROLES.BRANCH_MANAGER)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Managers cannot deactivate or suspend Super Admin, Branch Admin, or Branch Manager accounts'
    );
  }

  if (
    actor.role === ROLES.TEAM_LEADER &&
    employee.role !== ROLES.TELECALLER &&
    employee.role !== ROLES.EMPLOYEE
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Team Leaders can only activate or suspend Telecaller and Employee accounts in their own team'
    );
  }

  employee.status = status;
  if (status !== ACCOUNT_STATUS.ACTIVE) {
    employee.tokenVersion += 1;
    employee.isAvailableForLeads = false;
  }
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const resetEmployeePassword = async ({ actor, employeeId, newPassword }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to reset employee credentials'
    );
  }

  const employee = await User.findById(employeeId).select('+passwordHash');
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee);

  if (
    employee.role === ROLES.SUPER_ADMIN &&
    String(employee._id) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot reset another Super Admin password'
    );
  }
  if (
    actor.role === ROLES.BRANCH_ADMIN &&
    employee.role === ROLES.BRANCH_ADMIN &&
    String(employee._id) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admins cannot reset peer Branch Admin passwords'
    );
  }
  if (
    actor.role === ROLES.BRANCH_MANAGER &&
    (employee.role === ROLES.BRANCH_ADMIN ||
      (employee.role === ROLES.BRANCH_MANAGER &&
        String(employee._id) !== String(actor._id)))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Managers cannot reset Branch Admin or peer Branch Manager passwords'
    );
  }

  employee.passwordHash = await User.hashPassword(newPassword);
  employee.passwordChangedAt = new Date();
  employee.tokenVersion += 1;
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

export const updateEmployeeWorkStatus = async ({
  actor,
  employeeId,
  payload,
}) => {
  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee, { allowSelfOnlyForBasic: true });

  if (payload.workStatus !== undefined) {
    employee.workStatus = payload.workStatus;
  }
  if (payload.isAvailableForLeads !== undefined) {
    employee.isAvailableForLeads = payload.isAvailableForLeads;
  }
  employee.updatedBy = actor._id;
  await employee.save();

  return sanitizeUser(employee);
};

const countForUserIfModelExists = async (modelName, filter) => {
  const model = mongoose.models[modelName];
  if (!model) {
    return 0;
  }
  return model.countDocuments(filter);
};

export const getEmployeeStats = async ({ actor, employeeId }) => {
  const employee = await User.findById(employeeId);
  if (!employee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Employee not found');
  }

  ensureTargetAccess(actor, employee, { allowSelfOnlyForBasic: true });

  const orgId = employee.organizationId;
  const userObjId = employee._id;

  const [assignedLeads, totalCalls, completedCalls, pendingFollowUps] =
    await Promise.all([
      countForUserIfModelExists('Lead', {
        organizationId: orgId,
        assignedTo: userObjId,
      }),
      countForUserIfModelExists('Call', {
        organizationId: orgId,
        callerId: userObjId,
      }),
      countForUserIfModelExists('Call', {
        organizationId: orgId,
        callerId: userObjId,
        status: 'COMPLETED',
      }),
      countForUserIfModelExists('FollowUp', {
        organizationId: orgId,
        assignedTo: userObjId,
        status: 'PENDING',
      }),
    ]);

  return {
    employee: sanitizeUser(employee),
    workload: {
      activeLeadCount: employee.activeLeadCount,
      maxLeadCapacity: employee.maxLeadCapacity,
      utilizationPercent:
        employee.maxLeadCapacity > 0
          ? Number(
              (
                (employee.activeLeadCount / employee.maxLeadCapacity) *
                100
              ).toFixed(2)
            )
          : 0,
      workStatus: employee.workStatus,
      isAvailableForLeads: employee.isAvailableForLeads,
    },
    stats: {
      assignedLeads,
      totalCalls,
      completedCalls,
      pendingFollowUps,
    },
  };
};
