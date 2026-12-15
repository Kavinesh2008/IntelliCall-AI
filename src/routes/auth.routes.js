import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as authController from '../controllers/auth.controller.js';
import {
  authenticate,
  authorizeRoles,
} from '../middlewares/auth.middleware.js';
import {
  loginRateLimiter,
  passwordResetRateLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  acceptInvitationValidator,
  bootstrapSuperAdminValidator,
  changePasswordValidator,
  forgotPasswordValidator,
  loginValidator,
  refreshTokenValidator,
  resetPasswordValidator,
  signupSuperAdminValidator,
  updateAccountStatusValidator,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/setup-status', authController.getSetupStatus);

router.post(
  '/signup-super-admin',
  loginRateLimiter,
  validate(signupSuperAdminValidator),
  authController.signupSuperAdmin
);

router.post(
  '/register-organization',
  loginRateLimiter,
  validate(signupSuperAdminValidator),
  authController.signupSuperAdmin
);

router.post(
  '/bootstrap-super-admin',
  loginRateLimiter,
  validate(bootstrapSuperAdminValidator),
  authController.bootstrapSuperAdmin
);

router.post(
  '/register',
  loginRateLimiter,
  authController.register
);

router.post(
  '/login',
  loginRateLimiter,
  validate(loginValidator),
  authController.login
);

router.post(
  '/refresh',
  validate(refreshTokenValidator),
  authController.refresh
);

router.get('/invitation/:token', authController.verifyInvitation);

router.post(
  '/accept-invitation',
  passwordResetRateLimiter,
  validate(acceptInvitationValidator),
  authController.acceptInvitation
);

router.post('/logout', authenticate, authController.logout);

router.get('/me', authenticate, authController.getCurrentUser);

router.patch(
  '/change-password',
  authenticate,
  validate(changePasswordValidator),
  authController.changePassword
);

router.post(
  '/forgot-password',
  passwordResetRateLimiter,
  validate(forgotPasswordValidator),
  authController.forgotPassword
);

router.post(
  '/reset-password',
  passwordResetRateLimiter,
  validate(resetPasswordValidator),
  authController.resetPassword
);

router.patch(
  '/users/:userId/status',
  authenticate,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(updateAccountStatusValidator),
  authController.updateAccountStatus
);

export default router;
