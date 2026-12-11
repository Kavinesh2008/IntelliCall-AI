import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as leadController from '../controllers/lead.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { uploadSingleSpreadsheet } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addLeadNoteValidator,
  changeLeadStatusValidator,
  createLeadValidator,
  importLeadsQueryValidator,
  leadIdParamValidator,
  listLeadsValidator,
  updateLeadValidator,
} from '../validators/lead.validator.js';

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

router.post('/', validate(createLeadValidator), leadController.createLead);

router.get('/', validate(listLeadsValidator), leadController.listLeads);

router.post(
  '/import/preview',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  uploadSingleSpreadsheet('file'),
  leadController.previewLeadImport
);

router.post(
  '/import',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  uploadSingleSpreadsheet('file'),
  validate(importLeadsQueryValidator),
  leadController.importLeadsFromCsv
);

router.get('/:leadId', validate(leadIdParamValidator), leadController.getLeadById);

router.patch(
  '/:leadId',
  validate(updateLeadValidator),
  leadController.updateLead
);

router.delete(
  '/:leadId',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(leadIdParamValidator),
  leadController.archiveLead
);

router.patch(
  '/:leadId/status',
  validate(changeLeadStatusValidator),
  leadController.changeLeadStatus
);

router.post(
  '/:leadId/notes',
  validate(addLeadNoteValidator),
  leadController.addLeadNote
);

router.get(
  '/:leadId/timeline',
  validate(leadIdParamValidator),
  leadController.getLeadTimeline
);

export default router;
