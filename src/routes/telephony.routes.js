import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as callController from '../controllers/call.controller.js';
import * as telephonyAdminController from '../controllers/telephonyAdmin.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { webhookRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  incomingWebhookValidator,
  statusWebhookValidator,
} from '../validators/call.validator.js';
import {
  assignExtensionValidator,
  deactivateExtensionValidator,
  listExtensionsValidator,
  testAsteriskConnectionValidator,
  updateCentralNumbersValidator,
  updateTelephonyConfigValidator,
} from '../validators/telephonyAdmin.validator.js';

const router = Router();

router.get('/provider-status', authenticate, callController.getTelephonyStatus);

router.get(
  '/summary',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  telephonyAdminController.getPublicCentralSummary
);

router.get(
  '/my-extension',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  telephonyAdminController.getMyExtension
);

router.get(
  '/config',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN),
  telephonyAdminController.getTelephonyConfig
);

router.put(
  '/config',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateTelephonyConfigValidator),
  telephonyAdminController.updateTelephonyConfig
);

router.patch(
  '/central-numbers',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateCentralNumbersValidator),
  telephonyAdminController.updateCentralNumbers
);

router.post(
  '/test-connection',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(testAsteriskConnectionValidator),
  telephonyAdminController.testAsteriskConnection
);

router.get(
  '/asterisk/pjsip-config',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN),
  telephonyAdminController.generatePjsipConfig
);

router.get(
  '/extensions',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  validate(listExtensionsValidator),
  telephonyAdminController.listExtensions
);

router.post(
  '/extensions/assign',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN),
  validate(assignExtensionValidator),
  telephonyAdminController.assignExtension
);

router.patch(
  '/extensions/:extensionId/deactivate',
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN),
  validate(deactivateExtensionValidator),
  telephonyAdminController.deactivateExtension
);

router.post(
  '/webhooks/:provider/status',
  webhookRateLimiter,
  validate(statusWebhookValidator),
  callController.handleStatusWebhook
);

router.post(
  '/webhooks/:provider/incoming',
  webhookRateLimiter,
  validate(incomingWebhookValidator),
  callController.handleIncomingWebhook
);

export default router;
