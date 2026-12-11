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
  correctCustomerMemoryValidator,
  customerIdParamValidator,
} from '../validators/intelligence.validator.js';

const router = Router();

router.use(
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
    ROLES.TELECALLER,
    ROLES.EMPLOYEE
  )
);

router.get(
  '/:customerId/pre-call-brief',
  validate(customerIdParamValidator),
  intelligenceController.getPreCallBrief
);

router.patch(
  '/:customerId/corrections',
  validate(correctCustomerMemoryValidator),
  intelligenceController.correctCustomerMemory
);

export default router;
