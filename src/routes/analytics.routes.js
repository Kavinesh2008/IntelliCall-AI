import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as intelligenceController from '../controllers/intelligence.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  employeeDashboardQueryValidator,
  leadIdParamValidator,
  listLeadIntelligenceValidator,
  managementAnalyticsQueryValidator,
} from '../validators/intelligence.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.get(
  '/me',
  validate(employeeDashboardQueryValidator),
  intelligenceController.getMyPerformanceDashboard
);

router.get(
  '/employees/:employeeId',
  validate(employeeDashboardQueryValidator),
  intelligenceController.getEmployeeDashboard
);

router.get(
  '/overview',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(managementAnalyticsQueryValidator),
  intelligenceController.getManagementAnalytics
);

router.get(
  '/leads',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
    ROLES.TELECALLER,
    ROLES.EMPLOYEE
  ),
  validate(listLeadIntelligenceValidator),
  intelligenceController.listLeadIntelligence
);

router.get(
  '/leads/:leadId',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
    ROLES.TELECALLER,
    ROLES.EMPLOYEE
  ),
  validate(leadIdParamValidator),
  intelligenceController.evaluateLeadIntelligence
);

export default router;
