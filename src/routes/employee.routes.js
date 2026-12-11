import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as employeeController from '../controllers/employee.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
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
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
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
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(updateEmployeeValidator),
  employeeController.updateEmployeeProfile
);

router.patch(
  '/:employeeId/branch',
  authorizeRoles(ROLES.SUPER_ADMIN),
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
  validate(changeEmployeeRoleValidator),
  employeeController.changeEmployeeRole
);

router.patch(
  '/:employeeId/status',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(updateEmployeeStatusValidator),
  employeeController.updateEmployeeStatus
);

router.post(
  '/:employeeId/reset-password',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(resetEmployeePasswordValidator),
  employeeController.resetEmployeePassword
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
