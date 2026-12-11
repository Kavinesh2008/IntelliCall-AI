import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as governanceController from '../controllers/governance.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { reportQueryValidator } from '../validators/governance.validator.js';

const router = Router();

router.use(
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  )
);

router.get(
  '/overview',
  validate(reportQueryValidator),
  governanceController.getOverviewReport
);

router.get(
  '/branches',
  validate(reportQueryValidator),
  governanceController.getBranchReport
);

router.get(
  '/teams',
  validate(reportQueryValidator),
  governanceController.getTeamReport
);

router.get(
  '/employees',
  validate(reportQueryValidator),
  governanceController.getEmployeeReport
);

router.get(
  '/export',
  validate(reportQueryValidator),
  governanceController.exportReportCsv
);

router.get(
  '/export/excel',
  validate(reportQueryValidator),
  governanceController.exportReportExcel
);

router.get(
  '/export/pdf',
  validate(reportQueryValidator),
  governanceController.exportReportPdf
);

export default router;
