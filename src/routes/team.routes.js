import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as teamController from '../controllers/team.controller.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  restrictDemoAccount,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addTeamMemberValidator,
  assignTeamLeaderValidator,
  createTeamValidator,
  listTeamsValidator,
  teamIdParamValidator,
  teamMemberParamValidator,
  updateTeamStatusValidator,
  updateTeamValidator,
} from '../validators/team.validator.js';

const router = Router();

router.use(authenticate, enforceOrganizationScope({ requireAssigned: true }));

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(createTeamValidator),
  teamController.createTeam
);

router.get('/', validate(listTeamsValidator), teamController.listTeams);

router.get(
  '/:teamId',
  validate(teamIdParamValidator),
  teamController.getTeamById
);

router.patch(
  '/:teamId',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(updateTeamValidator),
  teamController.updateTeam
);

router.patch(
  '/:teamId/status',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  restrictDemoAccount('Demo accounts cannot deactivate teams.'),
  validate(updateTeamStatusValidator),
  teamController.updateTeamStatus
);

router.patch(
  '/:teamId/leader',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(assignTeamLeaderValidator),
  teamController.assignTeamLeader
);

router.post(
  '/:teamId/members',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(addTeamMemberValidator),
  teamController.addTeamMember
);

router.delete(
  '/:teamId/members/:employeeId',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(teamMemberParamValidator),
  teamController.removeTeamMember
);

router.get(
  '/:teamId/members',
  validate(teamIdParamValidator),
  teamController.getTeamMembers
);

router.get(
  '/:teamId/analytics',
  authorizeRoles(
    ROLES.SUPER_ADMIN,
    ROLES.BRANCH_ADMIN,
    ROLES.BRANCH_MANAGER,
    ROLES.TEAM_LEADER
  ),
  validate(teamIdParamValidator),
  teamController.getTeamAnalytics
);

router.delete(
  '/:teamId',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN, ROLES.BRANCH_MANAGER),
  validate(teamIdParamValidator),
  teamController.deleteTeam
);

export default router;
