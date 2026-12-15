import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as employeeController from '../controllers/employee.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  restrictDemoAccount,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  assignEmployeeBranchValidator,
  assignEmployeeTeamValidator,
  changeEmployeeRoleValidator,
  createEmployeeValidator,
  employeeIdParamValidator,
  listEmployeesValidator,
  resetEmployeePasswordValidator,
  updateEmployeeStatusValidator,
  updateEmployeeValidator,
  updateEmployeeWorkStatusValidator,
} from '../validators/employee.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.TEAM_LEADER),
  validate(createEmployeeValidator),
  employeeController.createEmployee
);

router.get(
  '/',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(listEmployeesValidator),
  employeeController.listEmployees
);

router.get(
  '/:employeeId',
  validate(employeeIdParamValidator),
  employeeController.getEmployeeById
);

router.patch(
  '/:employeeId',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(updateEmployeeValidator),
  employeeController.updateEmployeeProfile
);

router.patch(
  '/:employeeId/branch',
  authorizeRoles(ROLES.SUPER_ADMIN),
  restrictDemoAccount('Demo accounts cannot reassign employee branches.'),
  validate(assignEmployeeBranchValidator),
  employeeController.assignEmployeeBranch
);

router.patch(
  '/:employeeId/team',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(assignEmployeeTeamValidator),
  employeeController.assignEmployeeTeam
);

router.patch(
  '/:employeeId/role',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  restrictDemoAccount('Demo accounts cannot modify user roles.'),
  validate(changeEmployeeRoleValidator),
  employeeController.changeEmployeeRole
);

router.patch(
  '/:employeeId/status',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  restrictDemoAccount('Demo accounts cannot deactivate or alter user account status.'),
  validate(updateEmployeeStatusValidator),
  employeeController.updateEmployeeStatus
);

router.post(
  '/:employeeId/reset-password',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  restrictDemoAccount('Demo accounts cannot reset user passwords.'),
  validate(resetEmployeePasswordValidator),
  employeeController.resetEmployeePassword
);

router.post(
  '/:employeeId/resend-invitation',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.TEAM_LEADER),
  validate(employeeIdParamValidator),
  employeeController.resendInvitation
);

router.patch(
  '/:employeeId/work-status',
  validate(updateEmployeeWorkStatusValidator),
  employeeController.updateEmployeeWorkStatus
);

router.get(
  '/:employeeId/stats',
  validate(employeeIdParamValidator),
  employeeController.getEmployeeStats
);

export default router;
