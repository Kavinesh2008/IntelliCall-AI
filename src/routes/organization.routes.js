import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as organizationController from '../controllers/organization.controller.js';
import {
  authenticate,
  authorizeRoles,
  restrictDemoAccount,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createOrganizationValidator,
  listOrganizationsValidator,
  organizationIdParamValidator,
  updateOrganizationSettingsValidator,
  updateOrganizationStatusValidator,
  updateOrganizationValidator,
} from '../validators/organization.validator.js';

const router = Router();

// All organization routes require authenticated SUPER_ADMIN
router.use(authenticate, authorizeRoles(ROLES.SUPER_ADMIN));

router.post(
  '/',
  validate(createOrganizationValidator),
  organizationController.createOrganization
);

router.get(
  '/',
  validate(listOrganizationsValidator),
  organizationController.listOrganizations
);

router.get('/current', organizationController.getCurrentOrganization);

router.get(
  '/:organizationId',
  validate(organizationIdParamValidator),
  organizationController.getOrganizationById
);

router.patch(
  '/:organizationId',
  validate(updateOrganizationValidator),
  organizationController.updateOrganization
);

router.patch(
  '/:organizationId/settings',
  validate(updateOrganizationSettingsValidator),
  organizationController.updateOrganizationSettings
);

router.patch(
  '/:organizationId/status',
  restrictDemoAccount('Demo accounts cannot change organization status.'),
  validate(updateOrganizationStatusValidator),
  organizationController.updateOrganizationStatus
);

router.get(
  '/:organizationId/analytics',
  validate(organizationIdParamValidator),
  organizationController.getOrganizationAnalytics
);

router.delete(
  '/:organizationId',
  restrictDemoAccount('Demo accounts cannot delete organizations.'),
  validate(organizationIdParamValidator),
  organizationController.deleteOrganization
);

export default router;
