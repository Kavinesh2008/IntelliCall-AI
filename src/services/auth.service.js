import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES, SELF_REGISTER_ROLES } from '../constants/roles.js';
import { Branch } from '../models/Branch.model.js';
import { Organization } from '../models/Organization.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

export const sanitizeUser = (userDoc, scopeMeta = {}) => {
  if (!userDoc) {
    return null;
  }

  const branchObj =
    userDoc.branchId && typeof userDoc.branchId === 'object' && userDoc.branchId.name
      ? userDoc.branchId
      : null;
  const orgObj =
    userDoc.organizationId && typeof userDoc.organizationId === 'object' && userDoc.organizationId.name
      ? userDoc.organizationId
      : null;

  return {
    id: userDoc._id.toString(),
    employeeId: userDoc.employeeId || null,
    fullName: userDoc.fullName,
    username: userDoc.username || null,
    email: userDoc.email,
    phone: userDoc.phone || null,
    role: userDoc.role,
    organizationId: userDoc.organizationId
      ? (userDoc.organizationId._id || userDoc.organizationId).toString()
      : null,
    organizationName: scopeMeta.organizationName ?? orgObj?.name ?? null,
    branchId: userDoc.branchId
      ? (userDoc.branchId._id || userDoc.branchId).toString()
      : null,
    branchName: scopeMeta.branchName ?? branchObj?.name ?? null,
    branchCode: scopeMeta.branchCode ?? branchObj?.code ?? null,
    teamId: userDoc.teamId ? userDoc.teamId.toString() : null,
    designation: userDoc.designation || null,
    extensionNumber: userDoc.extensionNumber || null,
    extensionId: userDoc.extensionId ? userDoc.extensionId.toString() : null,
    joiningDate: userDoc.joiningDate || null,
    workStatus: userDoc.workStatus || null,
    isAvailableForLeads:
      userDoc.isAvailableForLeads !== undefined
        ? userDoc.isAvailableForLeads
        : true,
    canMakeCalls: Boolean(userDoc.canMakeCalls),
    isDemoAccount: Boolean(userDoc.isDemoAccount),
    emailVerified: Boolean(userDoc.emailVerified),
    invitationStatus: userDoc.invitationStatus || 'ACCEPTED',
    invitationSentAt: userDoc.invitationSentAt || null,
    invitationAcceptedAt: userDoc.invitationAcceptedAt || null,
    invitationExpiresAt: userDoc.invitationExpiresAt || null,
    createdBy: userDoc.createdBy ? userDoc.createdBy.toString() : null,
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

export const hashOpaqueToken = hashResetToken;

export const signRefreshToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      tokenVersion: user.tokenVersion,
      type: 'refresh',
      jti: crypto.randomUUID(),
    },
    env.jwtRefreshSecret || env.jwtSecret,
    { expiresIn: env.jwtRefreshExpiresIn || '7d' }
  );

export const issueSessionTokens = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashOpaqueToken(refreshToken);
  user.refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await user.save();
  return { accessToken, refreshToken };
};

export const getInitialSetupStatus = async () => {
  const superAdminExists = Boolean(
    await User.exists({ role: ROLES.SUPER_ADMIN })
  );
  return { superAdminExists };
};

export const bootstrapSuperAdmin = async ({
  fullName,
  email,
  password,
  phone,
  bootstrapKey,
  organizationName,
  organizationCode,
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

  if (organizationName) {
    const derivedCode = (
      organizationCode ||
      organizationName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 8)
        .toUpperCase() ||
      'ORG1'
    ).toUpperCase();
    const org = await Organization.create({
      name: organizationName,
      code: derivedCode,
      contactEmail: email,
      contactPhone: phone || '+910000000000',
      createdBy: superAdmin._id,
    });
    superAdmin.organizationId = org._id;
    await superAdmin.save();
  }

  const accessToken = signAccessToken(superAdmin);

  return {
    user: sanitizeUser(superAdmin),
    accessToken,
  };
};

export const signupInitialSuperAdmin = async ({
  organizationName,
  organizationCode,
  fullName,
  username,
  email,
  phone,
  password,
  role,
}) => {
  if (role !== undefined && role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Public registration cannot assign privileged or operational roles'
    );
  }

  const existingSuperAdmin = await User.exists({ role: ROLES.SUPER_ADMIN });
  if (existingSuperAdmin) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'Super Admin has already been registered. Please sign in or contact your administrator.'
    );
  }

  const existingEmail = await User.exists({ email });
  if (existingEmail) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'An account with this email already exists'
    );
  }

  if (username) {
    const existingUsername = await User.exists({ username: username.toLowerCase() });
    if (existingUsername) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'An account with this username already exists'
      );
    }
  }

  const passwordHash = await User.hashPassword(password);
  let superAdmin;
  try {
    superAdmin = await User.create({
      fullName,
      ...(username ? { username: username.toLowerCase() } : {}),
      email,
      passwordHash,
      phone: phone || null,
      role: ROLES.SUPER_ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
      lastLoginAt: new Date(),
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        'Super Admin, email, or username is already registered.'
      );
    }
    throw err;
  }

  const derivedCode = (
    organizationCode ||
    organizationName
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 8)
      .toUpperCase() ||
    'ORG1'
  ).toUpperCase();

  let org;
  try {
    org = await Organization.create({
      name: organizationName,
      code: derivedCode,
      contactEmail: email,
      contactPhone: phone || '+910000000000',
      createdBy: superAdmin._id,
    });
    superAdmin.organizationId = org._id;
    await superAdmin.save();
  } catch (err) {
    await User.findByIdAndDelete(superAdmin._id).catch(() => {});
    throw err;
  }

  const accessToken = signAccessToken(superAdmin);

  return {
    user: sanitizeUser(superAdmin, { organizationName: org.name }),
    accessToken,
  };
};

export const registerUser = async () => {
  throw new ApiError(
    HTTP_STATUS.FORBIDDEN,
    'Public self-registration is disabled. Accounts must be created by an authorized administrator.'
  );
};

export const loginUser = async ({ email, identifier, password }) => {
  const loginId = (identifier || email || '').trim().toLowerCase();
  const query = loginId.includes('@')
    ? { email: loginId }
    : { $or: [{ username: loginId }, { email: loginId }] };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email/username or password');
  }

  if (env.isProduction && user.isDemoAccount) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Demo accounts are disabled in production environments.'
    );
  }

  if (
    user.status === ACCOUNT_STATUS.PENDING_INVITATION ||
    user.invitationStatus === 'PENDING' ||
    !user.passwordHash
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Your account invitation is pending. Please check your email and complete account setup.'
    );
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email/username or password');
  }

  if (user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Account is ${user.status.toLowerCase()}. Please contact an administrator.`
    );
  }

  user.lastLoginAt = new Date();
  const { accessToken, refreshToken } = await issueSessionTokens(user);

  return {
    user: await sanitizeUserWithScope(user),
    accessToken,
    refreshToken,
  };
};

export const sanitizeUserWithScope = async (userDoc) => {
  if (!userDoc) return null;
  const [org, branch] = await Promise.all([
    userDoc.organizationId
      ? Organization.findById(userDoc.organizationId).select('name code').lean()
      : null,
    userDoc.branchId
      ? Branch.findById(userDoc.branchId).select('name code').lean()
      : null,
  ]);
  return sanitizeUser(userDoc, {
    organizationName: org?.name ?? null,
    branchName: branch?.name ?? null,
    branchCode: branch?.code ?? null,
  });
};

export const logoutUser = async (userId) => {
  await User.findByIdAndUpdate(userId, {
    $inc: { tokenVersion: 1 },
    $set: { refreshTokenHash: null, refreshTokenExpiresAt: null },
  });
};

export const refreshSessionToken = async (rawRefreshToken) => {
  if (!rawRefreshToken) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = jwt.verify(rawRefreshToken, env.jwtRefreshSecret || env.jwtSecret);
  } catch {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired refresh token');
  }

  if (!decoded?.sub || decoded.type !== 'refresh') {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid refresh token payload');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash +refreshTokenExpiresAt');
  if (!user || user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token is no longer valid');
  }

  if (decoded.tokenVersion !== user.tokenVersion || !user.refreshTokenHash) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Session has been revoked');
  }

  const incomingHash = hashOpaqueToken(rawRefreshToken);
  if (!timingSafeEquals(incomingHash, user.refreshTokenHash)) {
    // Possible token reuse: revoke all active sessions
    user.tokenVersion += 1;
    user.refreshTokenHash = null;
    user.refreshTokenExpiresAt = null;
    await user.save();
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token reuse detected; session revoked');
  }

  const { accessToken, refreshToken } = await issueSessionTokens(user);
  return {
    user: await sanitizeUserWithScope(user),
    accessToken,
    refreshToken,
  };
};

export const verifyInvitationToken = async (rawToken) => {
  if (!rawToken || String(rawToken).trim().length < 16) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid invitation token');
  }
  const tokenHash = hashOpaqueToken(String(rawToken).trim());
  const user = await User.findOne({
    invitationTokenHash: tokenHash,
    invitationStatus: 'PENDING',
    invitationExpiresAt: { $gt: new Date() },
  }).select('+invitationTokenHash +invitationExpiresAt');

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Invitation link is invalid or has expired'
    );
  }

  return {
    valid: true,
    user: await sanitizeUserWithScope(user),
  };
};

export const acceptInvitation = async ({ token, password }) => {
  const tokenHash = hashOpaqueToken(String(token || '').trim());
  const user = await User.findOne({
    invitationTokenHash: tokenHash,
    invitationStatus: 'PENDING',
    invitationExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +invitationTokenHash +invitationExpiresAt');

  if (!user) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Invitation link is invalid, expired, or has already been used'
    );
  }

  user.passwordHash = await User.hashPassword(password);
  user.passwordChangedAt = new Date();
  user.emailVerified = true;
  user.invitationStatus = 'ACCEPTED';
  user.invitationAcceptedAt = new Date();
  user.status = ACCOUNT_STATUS.ACTIVE;
  user.invitationTokenHash = null;
  user.invitationExpiresAt = null;
  user.lastLoginAt = new Date();

  const { accessToken, refreshToken } = await issueSessionTokens(user);
  return {
    user: await sanitizeUserWithScope(user),
    accessToken,
    refreshToken,
  };
};

export const changeUserPassword = async (
  userId,
  { currentPassword, newPassword }
) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }
  if (user.isDemoAccount) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Demo account passwords cannot be modified.'
    );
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

  if (
    actor.role === ROLES.BRANCH_MANAGER ||
    actor.role === ROLES.BRANCH_ADMIN
  ) {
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
      targetUser.role === ROLES.BRANCH_ADMIN ||
      (actor.role === ROLES.BRANCH_MANAGER &&
        targetUser.role === ROLES.BRANCH_MANAGER)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch administrators/managers cannot modify higher or peer admin accounts'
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
