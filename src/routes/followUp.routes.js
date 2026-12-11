import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as followUpController from '../controllers/followUp.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  completeFollowUpValidator,
  createFollowUpValidator,
  escalateFollowUpValidator,
  listFollowUpsValidator,
  rescheduleFollowUpValidator,
} from '../validators/followUp.validator.js';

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

router.post(
  '/',
  validate(createFollowUpValidator),
  followUpController.createFollowUp
);

router.get(
  '/',
  validate(listFollowUpsValidator),
  followUpController.listFollowUps
);

router.patch(
  '/:followUpId/complete',
  validate(completeFollowUpValidator),
  followUpController.completeFollowUp
);

router.patch(
  '/:followUpId/reschedule',
  validate(rescheduleFollowUpValidator),
  followUpController.rescheduleFollowUp
);

router.patch(
  '/:followUpId/escalate',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(escalateFollowUpValidator),
  followUpController.escalateFollowUp
);

export default router;
