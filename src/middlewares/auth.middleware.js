import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
};

const toIdString = (value) => (value ? String(value) : null);

/**
 * Verifies JWT, checks DB account status, tokenVersion revocation, and passwordChangedAt.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Authentication token is required'
    );
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Authentication token expired'
      );
    }
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Invalid authentication token'
    );
  }

  if (!decoded?.sub) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Invalid authentication token payload'
    );
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Authentication failed: user no longer exists'
    );
  }

  if (user.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      `Account is ${user.status.toLowerCase()}. Please contact an administrator.`
    );
  }

  if (decoded.tokenVersion !== user.tokenVersion) {
    throw new ApiError(
      HTTP_STATUS.UNAUTHORIZED,
      'Session has been revoked. Please log in again.'
    );
  }

  if (user.passwordChangedAt && decoded.iat) {
    const passwordChangedSeconds = Math.floor(
      user.passwordChangedAt.getTime() / 1000
    );
    if (decoded.iat < passwordChangedSeconds) {
      throw new ApiError(
        HTTP_STATUS.UNAUTHORIZED,
        'Password was recently changed. Please log in again.'
      );
    }
  }

  req.user = user;
  req.auth = {
    userId: toIdString(user._id),
    role: user.role,
    organizationId: toIdString(user.organizationId),
    branchId: toIdString(user.branchId),
    tokenVersion: user.tokenVersion,
    isDemoAccount: Boolean(user.isDemoAccount),
  };

  next();
});

/**
 * Blocks destructive or privilege-altering operations for dedicated demo accounts.
 */
export const restrictDemoAccount = (
  message = 'This action is restricted in demo mode to protect shared evaluation data.'
) => (req, _res, next) => {
  if (req.user?.isDemoAccount) {
    return next(new ApiError(HTTP_STATUS.FORBIDDEN, message));
  }
  return next();
};

/**
 * Restricts route access to users possessing one of the permitted roles.
 */
export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(
      new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required')
    );
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'You do not have permission to perform this action'
      )
    );
  }

  return next();
};

/**
 * Enforces strict multi-tenant organization isolation.
 * Never trusts client-supplied organizationId values that conflict with req.user.organizationId.
 */
export const enforceOrganizationScope = (options = {}) => {
  const {
    resolveTargetOrgId = (req) =>
      req.params?.organizationId ||
      req.body?.organizationId ||
      req.query?.organizationId ||
      null,
    requireAssigned = false,
  } = options;

  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required');
    }

    const userOrgId = toIdString(req.user.organizationId);
    const targetOrgId = toIdString(await resolveTargetOrgId(req));

    if (requireAssigned && !userOrgId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an organization'
      );
    }

    if (targetOrgId && (!userOrgId || targetOrgId !== userOrgId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-organization access is forbidden'
      );
    }

    req.scope = {
      ...(req.scope || {}),
      organizationId: userOrgId,
    };

    next();
  });
};

/**
 * Enforces branch-level isolation.
 * SUPER_ADMIN can access any branch within their own organization.
 * All other roles are restricted to their assigned branchId.
 */
export const enforceBranchScope = (options = {}) => {
  const {
    resolveTargetBranchId = (req) =>
      req.params?.branchId ||
      req.body?.branchId ||
      req.query?.branchId ||
      null,
    requireAssignedForNonAdmin = true,
  } = options;

  return asyncHandler(async (req, _res, next) => {
    if (!req.user) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required');
    }

    const targetBranchId = toIdString(await resolveTargetBranchId(req));

    if (req.user.role === ROLES.SUPER_ADMIN) {
      req.scope = {
        ...(req.scope || {}),
        organizationId: toIdString(req.user.organizationId),
        branchId: targetBranchId || null,
      };
      return next();
    }

    const userBranchId = toIdString(req.user.branchId);
    if (requireAssignedForNonAdmin && !userBranchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an authorized branch'
      );
    }

    if (targetBranchId && (!userBranchId || targetBranchId !== userBranchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch access is forbidden'
      );
    }

    req.scope = {
      ...(req.scope || {}),
      organizationId: toIdString(req.user.organizationId),
      branchId: userBranchId,
    };

    return next();
  });
};

/**
 * Builds a MongoDB query filter enforcing organization and branch boundaries.
 */
export const buildTenantFilter = (user, requestedBranchId = null) => {
  const filter = {
    organizationId: user.organizationId || null,
  };

  if (user.role === ROLES.SUPER_ADMIN) {
    if (requestedBranchId) {
      filter.branchId = requestedBranchId;
    }
  } else {
    filter.branchId = user.branchId || null;
  }

  return filter;
};
