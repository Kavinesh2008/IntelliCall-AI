import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as customerController from '../controllers/customer.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
} from '../middlewares/auth.middleware.js';
import { uploadSingleCsv } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addCustomerNoteValidator,
  createCustomerValidator,
  customerIdParamValidator,
  importCustomersQueryValidator,
  listCustomersValidator,
  reviewDuplicateValidator,
  updateCustomerValidator,
} from '../validators/customer.validator.js';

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
  validate(createCustomerValidator),
  customerController.createCustomer
);

router.get(
  '/',
  validate(listCustomersValidator),
  customerController.listCustomers
);

router.get(
  '/duplicates',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(listCustomersValidator),
  customerController.listPotentialDuplicates
);

router.get(
  '/export',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(listCustomersValidator),
  customerController.exportCustomersToCsv
);

router.post(
  '/import',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  uploadSingleCsv('file'),
  validate(importCustomersQueryValidator),
  customerController.importCustomersFromCsv
);

router.get(
  '/:customerId',
  validate(customerIdParamValidator),
  customerController.getCustomerById
);

router.patch(
  '/:customerId',
  validate(updateCustomerValidator),
  customerController.updateCustomer
);

router.post(
  '/:customerId/notes',
  validate(addCustomerNoteValidator),
  customerController.addCustomerNote
);

router.patch(
  '/:customerId/duplicate-review',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(reviewDuplicateValidator),
  customerController.reviewPotentialDuplicate
);

router.get(
  '/:customerId/history',
  validate(customerIdParamValidator),
  customerController.getCustomerHistory
);

export default router;
