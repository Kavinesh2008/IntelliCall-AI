import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as callController from '../controllers/call.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  callIdParamValidator,
  initiateCallValidator,
  listCallsValidator,
  simulateMockCallStatusValidator,
  submitCallOutcomeValidator,
} from '../validators/call.validator.js';

const router = Router();

router.use(
  authenticate,
  enforceOrganizationScope({ requireAssigned: true }),
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER,
    ROLES.TELECALLER
  )
);

router.post('/', validate(initiateCallValidator), callController.initiateCall);

router.get('/', validate(listCallsValidator), callController.listCalls);

router.get('/:callId', validate(callIdParamValidator), callController.getCallById);

router.post(
  '/:callId/simulate-status',
  validate(simulateMockCallStatusValidator),
  callController.simulateMockCallStatus
);

router.post(
  '/:callId/sync',
  validate(callIdParamValidator),
  callController.syncCallStatus
);

router.get(
  '/:callId/recording',
  validate(callIdParamValidator),
  callController.getRecordingAccess
);

router.post(
  '/:callId/outcome',
  validate(submitCallOutcomeValidator),
  callController.submitCallOutcome
);

export default router;
