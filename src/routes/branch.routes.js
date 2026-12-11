import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as branchController from '../controllers/branch.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  restrictDemoAccount,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  assignBranchAdminValidator,
  assignBranchManagerValidator,
  branchIdParamValidator,
  createBranchValidator,
  listBranchesValidator,
  updateBranchSettingsValidator,
  updateBranchStatusValidator,
  updateBranchValidator,
} from '../validators/branch.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(createBranchValidator),
  branchController.createBranch
);

router.get('/', validate(listBranchesValidator), branchController.listBranches);

router.get(
  '/:branchId',
  validate(branchIdParamValidator),
  branchController.getBranchById
);

router.patch(
  '/:branchId',
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateBranchValidator),
  branchController.updateBranch
);

router.patch(
  '/:branchId/settings',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(updateBranchSettingsValidator),
  branchController.updateBranchSettings
);

router.patch(
  '/:branchId/status',
  authorizeRoles(ROLES.SUPER_ADMIN),
  restrictDemoAccount('Demo accounts cannot deactivate or alter branch status.'),
  validate(updateBranchStatusValidator),
  branchController.updateBranchStatus
);

router.patch(
  '/:branchId/manager',
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(assignBranchManagerValidator),
  branchController.assignBranchManager
);

router.patch(
  '/:branchId/admin',
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(assignBranchAdminValidator),
  branchController.assignBranchAdmin
);

router.get(
  '/:branchId/overview',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(branchIdParamValidator),
  branchController.getBranchOverview
);

router.delete(
  '/:branchId',
  authorizeRoles(ROLES.SUPER_ADMIN),
  restrictDemoAccount('Demo accounts cannot delete branches.'),
  validate(branchIdParamValidator),
  branchController.deleteBranch
);

export default router;
