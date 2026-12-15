import { Router } from 'express';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  restrictDemoAccount,
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { Branch } from '../models/Branch.model.js';
import { Call } from '../models/Call.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Lead } from '../models/Lead.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import * as employeeService from '../services/employee.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  employeeIdParamValidator,
  updateEmployeeStatusValidator,
  updateEmployeeValidator,
} from '../validators/employee.validator.js';

export const superAdminRouter = Router();
superAdminRouter.use(
  authenticate,
  authorizeRoles(ROLES.SUPER_ADMIN),
  enforceOrganizationScope({ requireAssigned: true })
);

superAdminRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const orgId = req.user.organizationId;
    const [totalBranches, branchAdmins, branches] = await Promise.all([
      Branch.countDocuments({ organizationId: orgId }),
      User.find({ organizationId: orgId, role: ROLES.BRANCH_ADMIN })
        .populate('branchId', 'name code')
        .populate('createdBy', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(50),
      Branch.find({ organizationId: orgId }).select('name code status').sort({ name: 1 }),
    ]);

    const totalBranchAdmins = branchAdmins.length;
    const activeAccounts = branchAdmins.filter(
      (u) => u.status === ACCOUNT_STATUS.ACTIVE && u.invitationStatus !== 'PENDING'
    ).length;
    const pendingInvitations = branchAdmins.filter(
      (u) => u.invitationStatus === 'PENDING'
    ).length;

    res.status(HTTP_STATUS.OK).json(
      new ApiResponse(HTTP_STATUS.OK, 'Super Admin dashboard retrieved', {
        summary: {
          totalBranches,
          totalBranchAdmins,
          activeAccounts,
          pendingInvitations,
        },
        branches,
        branchAdmins,
      })
    );
  })
);

superAdminRouter.get(
  '/branch-admins',
  asyncHandler(async (req, res) => {
    const result = await employeeService.listEmployees({
      actor: req.user,
      query: { ...req.query, role: ROLES.BRANCH_ADMIN },
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Branch Admins retrieved', result));
  })
);

superAdminRouter.post(
  '/branch-admins',
  asyncHandler(async (req, res) => {
    const result = await employeeService.createEmployee({
      actor: req.user,
      payload: { ...req.body, role: ROLES.BRANCH_ADMIN },
    });
    res
      .status(HTTP_STATUS.CREATED)
      .json(
        new ApiResponse(
          HTTP_STATUS.CREATED,
          'Branch Admin account created successfully',
          { user: result }
        )
      );
  })
);

superAdminRouter.get(
  '/branch-admins/:employeeId',
  validate(employeeIdParamValidator),
  asyncHandler(async (req, res) => {
    const user = await employeeService.getEmployeeById({
      actor: req.user,
      employeeId: req.params.employeeId,
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Branch Admin retrieved', { user }));
  })
);

superAdminRouter.patch(
  '/branch-admins/:employeeId',
  validate(updateEmployeeValidator),
  asyncHandler(async (req, res) => {
    const user = await employeeService.updateEmployeeProfile({
      actor: req.user,
      employeeId: req.params.employeeId,
      payload: req.body,
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Branch Admin updated', { user }));
  })
);

superAdminRouter.patch(
  '/branch-admins/:employeeId/status',
  restrictDemoAccount('Demo accounts cannot alter Branch Admin account status.'),
  validate(updateEmployeeStatusValidator),
  asyncHandler(async (req, res) => {
    const user = await employeeService.updateEmployeeStatus({
      actor: req.user,
      employeeId: req.params.employeeId,
      status: req.body.status,
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Branch Admin status updated', { user }));
  })
);

superAdminRouter.post(
  '/branch-admins/:employeeId/resend-invitation',
  validate(employeeIdParamValidator),
  asyncHandler(async (req, res) => {
    const result = await employeeService.resendEmployeeInvitation({
      actor: req.user,
      employeeId: req.params.employeeId,
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Branch Admin invitation resent', result));
  })
);

export const branchAdminRouter = Router();
branchAdminRouter.use(
  authenticate,
  authorizeRoles(ROLES.BRANCH_ADMIN),
  enforceOrganizationScope({ requireAssigned: true })
);

branchAdminRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const orgId = req.user.organizationId;
    const branchId = req.user.branchId;
    const [teamLeaders, teams, totalEmployees, totalLeads, totalCalls, pendingFollowUps] =
      await Promise.all([
        User.find({ organizationId: orgId, branchId, role: ROLES.TEAM_LEADER })
          .populate('teamId', 'name code')
          .sort({ createdAt: -1 }),
        Team.find({ organizationId: orgId, branchId }).select('name code status teamLeaderId'),
        User.countDocuments({ organizationId: orgId, branchId }),
        Lead.countDocuments({ organizationId: orgId, branchId }),
        Call.countDocuments({ organizationId: orgId, branchId }),
        FollowUp.countDocuments({ organizationId: orgId, branchId, status: { $in: ['PENDING', 'OVERDUE'] } }),
      ]);

    res.status(HTTP_STATUS.OK).json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch Admin dashboard retrieved', {
        summary: {
          totalEmployees,
          totalTeams: teams.length,
          totalTeamLeaders: teamLeaders.length,
          totalLeads,
          totalCalls,
          pendingFollowUps,
        },
        teams,
        teamLeaders,
      })
    );
  })
);

branchAdminRouter.get(
  '/team-leaders',
  asyncHandler(async (req, res) => {
    const result = await employeeService.listEmployees({
      actor: req.user,
      query: { ...req.query, role: ROLES.TEAM_LEADER },
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Team Leaders retrieved', result));
  })
);

branchAdminRouter.post(
  '/team-leaders',
  asyncHandler(async (req, res) => {
    const result = await employeeService.createEmployee({
      actor: req.user,
      payload: { ...req.body, role: ROLES.TEAM_LEADER },
    });
    res
      .status(HTTP_STATUS.CREATED)
      .json(
        new ApiResponse(
          HTTP_STATUS.CREATED,
          'Team Leader account created successfully',
          { user: result }
        )
      );
  })
);

export const teamLeaderRouter = Router();
teamLeaderRouter.use(
  authenticate,
  authorizeRoles(ROLES.TEAM_LEADER),
  enforceOrganizationScope({ requireAssigned: true })
);

teamLeaderRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const orgId = req.user.organizationId;
    const branchId = req.user.branchId;
    const teamId = req.user.teamId;

    const memberFilter = {
      organizationId: orgId,
      branchId,
      ...(teamId ? { teamId } : {}),
      role: { $in: [ROLES.TELECALLER, ROLES.EMPLOYEE] },
    };

    const [members, assignedLeads, completedCalls, overdueFollowUps] = await Promise.all([
      User.find(memberFilter).sort({ createdAt: -1 }),
      Lead.countDocuments({ organizationId: orgId, branchId, ...(teamId ? { teamId } : {}) }),
      Call.countDocuments({ organizationId: orgId, branchId, status: 'COMPLETED' }),
      FollowUp.countDocuments({ organizationId: orgId, branchId, status: 'OVERDUE' }),
    ]);

    res.status(HTTP_STATUS.OK).json(
      new ApiResponse(HTTP_STATUS.OK, 'Team Leader dashboard retrieved', {
        summary: {
          totalMembers: members.length,
          assignedLeads,
          completedCalls,
          overdueFollowUps,
        },
        members,
      })
    );
  })
);

teamLeaderRouter.get(
  '/members',
  asyncHandler(async (req, res) => {
    const result = await employeeService.listEmployees({
      actor: req.user,
      query: req.query,
    });
    res
      .status(HTTP_STATUS.OK)
      .json(new ApiResponse(HTTP_STATUS.OK, 'Team members retrieved', result));
  })
);

teamLeaderRouter.post(
  '/members',
  asyncHandler(async (req, res) => {
    const result = await employeeService.createEmployee({
      actor: req.user,
      payload: req.body,
    });
    res
      .status(HTTP_STATUS.CREATED)
      .json(
        new ApiResponse(
          HTTP_STATUS.CREATED,
          'Team member account created successfully',
          { user: result }
        )
      );
  })
);
