import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as leadAssignmentController from '../controllers/leadAssignment.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  autoAssignLeadValidator,
  bulkAssignLeadsValidator,
  eligibilityQueryValidator,
  leadAssignmentHistoryParamValidator,
  manualAssignLeadValidator,
  rebalanceLeadsValidator,
} from '../validators/leadAssignment.validator.js';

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

router.post(
  '/auto',
  validate(autoAssignLeadValidator),
  leadAssignmentController.autoAssignLead
);

router.post(
  '/manual',
  validate(manualAssignLeadValidator),
  leadAssignmentController.manualAssignLead
);

router.post(
  '/bulk',
  validate(bulkAssignLeadsValidator),
  leadAssignmentController.bulkAssignLeads
);

router.post(
  '/rebalance',
  validate(rebalanceLeadsValidator),
  leadAssignmentController.rebalanceUnassignedLeads
);

router.get(
  '/eligibility',
  validate(eligibilityQueryValidator),
  leadAssignmentController.previewEligibility
);

router.get(
  '/leads/:leadId/history',
  validate(leadAssignmentHistoryParamValidator),
  leadAssignmentController.getLeadAssignmentHistory
);

export default router;
