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
  callIdParamValidator,
  listAnalysesValidator,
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
  '/',
  validate(listAnalysesValidator),
  intelligenceController.listCallAnalyses
);

router.post(
  '/calls/:callId/analyze',
  validate(callIdParamValidator),
  intelligenceController.queueCallAnalysis
);

router.get(
  '/calls/:callId',
  validate(callIdParamValidator),
  intelligenceController.getCallAnalysis
);

export default router;
