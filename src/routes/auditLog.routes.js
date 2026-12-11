import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as governanceController from '../controllers/governance.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { listAuditLogsValidator } from '../validators/governance.validator.js';

const router = Router();

router.use(
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER)
);

router.get(
  '/',
  validate(listAuditLogsValidator),
  governanceController.listAuditLogs
);

export default router;
