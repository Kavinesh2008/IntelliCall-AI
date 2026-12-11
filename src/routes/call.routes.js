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
  initiateInternalCallValidator,
  listCallsValidator,
  simulateMockCallStatusValidator,
  submitCallOutcomeValidator,
  updateInternalCallStatusValidator,
} from '../validators/call.validator.js';

const router = Router();

router.get('/recordings/stream/:token', callController.streamRecordingByToken);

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

router.post(
  '/internal',
  validate(initiateInternalCallValidator),
  callController.initiateInternalCall
);

router.patch(
  '/:callId/internal-status',
  validate(updateInternalCallStatusValidator),
  callController.updateInternalCallStatus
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

router.post(
  '/:callId/hangup',
  validate(callIdParamValidator),
  callController.hangupCall
);

router.post(
  '/:callId/hold',
  validate(callIdParamValidator),
  callController.toggleHoldCall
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
