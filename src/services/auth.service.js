import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES, SELF_REGISTER_ROLES } from '../constants/roles.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

export const sanitizeUser = (userDoc) => {
  if (!userDoc) {
    return null;
  }

  return {
    id: userDoc._id.toString(),
    employeeId: userDoc.employeeId || null,
    fullName: userDoc.fullName,
    email: userDoc.email,
    phone: userDoc.phone || null,
    role: userDoc.role,
    organizationId: userDoc.organizationId
      ? userDoc.organizationId.toString()
      : null,
    branchId: userDoc.branchId ? userDoc.branchId.toString() : null,
    teamId: userDoc.teamId ? userDoc.teamId.toString() : null,
    designation: userDoc.designation || null,
    joiningDate: userDoc.joiningDate || null,
    workStatus: userDoc.workStatus || null,
    isAvailableForLeads:
      userDoc.isAvailableForLeads !== undefined
        ? userDoc.isAvailableForLeads
        : true,
    maxLeadCapacity: userDoc.maxLeadCapacity ?? 50,
    activeLeadCount: userDoc.activeLeadCount ?? 0,
    skills: Array.isArray(userDoc.skills) ? userDoc.skills : [],
    languages: Array.isArray(userDoc.languages) ? userDoc.languages : [],
    status: userDoc.status,
    lastLoginAt: userDoc.lastLoginAt || null,
    createdAt: userDoc.createdAt,
    updatedAt: userDoc.updatedAt,
  };
};

export const signAccessToken = (user) => {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    organizationId: user.organizationId ? user.organizationId.toString() : null,
    branchId: user.branchId ? user.branchId.toString() : null,
    tokenVersion: user.tokenVersion,
  };

  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

const timingSafeEquals = (left, right) => {
  if (!left || !right) {
    return false;
  }
  const leftBuf = Buffer.from(String(left), 'utf8');
  const rightBuf = Buffer.from(String(right), 'utf8');
  if (leftBuf.length !== rightBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(leftBuf, rightBuf);
};

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(rawToken).digest('hex');

export const bootstrapSuperAdmin = async ({
  fullName,
  email,
  password,
  phone,
  bootstrapKey,
}) => {
  if (!env.bootstrapAdminKey) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      'Super Admin bootstrap is not configured on this server'
    );
  }

  if (!timingSafeEquals(bootstrapKey, env.bootstrapAdminKey)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Invalid Super Admin bootstrap key'
    );
  }

  const existingSuperAdmin = await User.exists({ role: ROLES.SUPER_ADMIN });
  if (existingSuperAdmin) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Super Admin bootstrap has already been completed'
    );
  }

  const existingEmail = await User.exists({ email });
  if (existingEmail) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'An account with this email already exists'
    );
  }

  const passwordHash = await User.hashPassword(password);
  const superAdmin = await User.create({
    fullName,
    email,
    passwordHash,
    phone: phone || null,
    role: ROLES.SUPER_ADMIN,
    status: ACCOUNT_STATUS.ACTIVE,
    lastLoginAt: new Date(),
  });

  const accessToken = signAccessToken(superAdmin);

  return {
    user: sanitizeUser(superAdmin),
    accessToken,
  };
};

export const registerUser = async ({
  fullName,
  email,
  password,
  phone,
  role,
  organizationId,
  branchId,
}) => {
  if (role && !SELF_REGISTER_ROLES.includes(role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Public registration cannot assign privileged roles'
    );
  }

  if (organizationId || branchId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Public registration cannot self-assign organization or branch'
    );
  }

  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'An account with this email already exists'
    );
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    phone: phone || null,
    role: role || ROLES.EMPLOYEE,
    organizationId: null,
    branchId: null,
    status: ACCOUNT_STATUS.ACTIVE,
  });

  const accessToken = signAccessToken(user);

  return {
    user: sanitizeUser(user),
    accessToken,
  };
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  if (user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Account is ${user.status.toLowerCase()}. Please contact an administrator.`
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);

  return {
    user: sanitizeUser(user),
    accessToken,
  };
};

export const logoutUser = async (userId) => {
  await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
};

export const changeUserPassword = async (
  userId,
  { currentPassword, newPassword }
) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  const isCurrentValid = await user.comparePassword(currentPassword);
  if (!isCurrentValid) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Current password is incorrect'
    );
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  await user.save();

  const accessToken = signAccessToken(user);

  return {
    user: sanitizeUser(user),
    accessToken,
  };
};

export const requestPasswordReset = async ({ email, onTokenGenerated }) => {
  const user = await User.findOne({ email });
  if (!user || user.status !== ACCOUNT_STATUS.ACTIVE) {
    return { issued: false };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashResetToken(rawToken);
  user.resetPasswordExpiresAt = new Date(
    Date.now() + env.resetTokenExpiresMinutes * 60 * 1000
  );
  await user.save();

  if (typeof onTokenGenerated === 'function') {
    await onTokenGenerated({ user: sanitizeUser(user), rawToken });
  }

  return { issued: true };
};

export const resetUserPassword = async ({ token, newPassword }) => {
  const tokenHash = hashResetToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Password reset token is invalid or has expired'
    );
  }

  if (user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Account is ${user.status.toLowerCase()}. Cannot reset password.`
    );
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  return { user: sanitizeUser(user) };
};

export const updateUserAccountStatus = async ({
  actor,
  targetUserId,
  status,
}) => {
  if (String(actor._id) === String(targetUserId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'You cannot change your own account status'
    );
  }

  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Target user not found');
  }

  const actorOrgId = actor.organizationId ? String(actor.organizationId) : null;
  const targetOrgId = targetUser.organizationId
    ? String(targetUser.organizationId)
    : null;

  if (actorOrgId !== targetOrgId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cannot manage users from another organization'
    );
  }

  if (actor.role === ROLES.BRANCH_MANAGER) {
    const actorBranchId = actor.branchId ? String(actor.branchId) : null;
    const targetBranchId = targetUser.branchId
      ? String(targetUser.branchId)
      : null;

    if (!actorBranchId || actorBranchId !== targetBranchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot manage users outside your assigned branch'
      );
    }

    if (
      targetUser.role === ROLES.SUPER_ADMIN ||
      targetUser.role === ROLES.BRANCH_MANAGER
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch managers cannot modify Super Admin or Branch Manager accounts'
      );
    }
  }

  targetUser.status = status;
  if (status !== ACCOUNT_STATUS.ACTIVE) {
    targetUser.tokenVersion += 1;
  }
  await targetUser.save();

  return { user: sanitizeUser(targetUser) };
};
