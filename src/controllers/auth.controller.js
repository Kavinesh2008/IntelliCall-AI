import { env } from '../config/env.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as authService from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const REFRESH_COOKIE_NAME = 'ic_refresh_token';

const setRefreshCookie = (res, refreshToken) => {
  if (!refreshToken) return;
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
};

const extractCookie = (req, name) => {
  const raw = req.headers.cookie;
  if (!raw) return null;
  const parts = raw.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
};

export const getSetupStatus = asyncHandler(async (_req, res) => {
  const status = await authService.getInitialSetupStatus();
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Initial setup status retrieved', status));
});

export const bootstrapSuperAdmin = asyncHandler(async (req, res) => {
  const bootstrapKey =
    req.headers['x-bootstrap-key'] || req.body.bootstrapKey;

  const result = await authService.bootstrapSuperAdmin({
    ...req.body,
    bootstrapKey,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Super Admin account bootstrapped successfully',
        result
      )
    );
});

export const signupSuperAdmin = asyncHandler(async (req, res) => {
  const result = await authService.signupInitialSuperAdmin(req.body);

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Organization and Super Admin account created successfully',
        result
      )
    );
});

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'User registered successfully',
        result
      )
    );
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  setRefreshCookie(res, result.refreshToken);

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Login successful', result));
});

export const refresh = asyncHandler(async (req, res) => {
  const token =
    req.body?.refreshToken || extractCookie(req, REFRESH_COOKIE_NAME);
  const result = await authService.refreshSessionToken(token);
  setRefreshCookie(res, result.refreshToken);

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Session refreshed', result));
});

export const verifyInvitation = asyncHandler(async (req, res) => {
  const result = await authService.verifyInvitationToken(req.params.token);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Invitation is valid', result));
});

export const acceptInvitation = asyncHandler(async (req, res) => {
  const result = await authService.acceptInvitation(req.body);
  setRefreshCookie(res, result.refreshToken);

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Invitation accepted and password set successfully',
        result
      )
    );
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser(req.user._id);
  clearRefreshCookie(res);

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Logged out successfully. Active sessions revoked.'
      )
    );
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(HTTP_STATUS.OK).json(
    new ApiResponse(HTTP_STATUS.OK, 'Authenticated user retrieved', {
      user: await authService.sanitizeUserWithScope(req.user),
    })
  );
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changeUserPassword(req.user._id, req.body);

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Password changed successfully. Previous sessions have been revoked.',
        result
      )
    );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset({ email: req.body.email });

  res.status(HTTP_STATUS.OK).json(
    new ApiResponse(
      HTTP_STATUS.OK,
      'If an active account with that email exists, password reset instructions have been issued.'
    )
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetUserPassword(req.body);

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Password has been reset successfully. Please log in with your new password.',
        result
      )
    );
});

export const updateAccountStatus = asyncHandler(async (req, res) => {
  const result = await authService.updateUserAccountStatus({
    actor: req.user,
    targetUserId: req.params.userId,
    status: req.body.status,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Account status updated successfully',
        result
      )
    );
});
