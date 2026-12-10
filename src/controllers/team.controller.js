import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as teamService from '../services/team.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createTeam = asyncHandler(async (req, res) => {
  const team = await teamService.createTeam({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(HTTP_STATUS.CREATED, 'Team created successfully', { team })
    );
});

export const listTeams = asyncHandler(async (req, res) => {
  const { teams, meta } = await teamService.listTeams({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Teams retrieved successfully',
        { teams },
        meta
      )
    );
});

export const getTeamById = asyncHandler(async (req, res) => {
  const team = await teamService.getTeamById({
    actor: req.user,
    teamId: req.params.teamId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Team retrieved successfully', { team }));
});

export const updateTeam = asyncHandler(async (req, res) => {
  const team = await teamService.updateTeam({
    actor: req.user,
    teamId: req.params.teamId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Team updated successfully', { team }));
});

export const updateTeamStatus = asyncHandler(async (req, res) => {
  const team = await teamService.updateTeamStatus({
    actor: req.user,
    teamId: req.params.teamId,
    status: req.body.status,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Team status updated successfully', {
        team,
      })
    );
});

export const assignTeamLeader = asyncHandler(async (req, res) => {
  const team = await teamService.assignTeamLeader({
    actor: req.user,
    teamId: req.params.teamId,
    teamLeaderId: req.body.teamLeaderId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Team leader updated successfully', {
        team,
      })
    );
});

export const addTeamMember = asyncHandler(async (req, res) => {
  const member = await teamService.addTeamMember({
    actor: req.user,
    teamId: req.params.teamId,
    employeeId: req.body.employeeId,
    allowReassign: req.body.allowReassign,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee added to team successfully', {
        member,
      })
    );
});

export const removeTeamMember = asyncHandler(async (req, res) => {
  const member = await teamService.removeTeamMember({
    actor: req.user,
    teamId: req.params.teamId,
    employeeId: req.params.employeeId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee removed from team successfully',
        { member }
      )
    );
});

export const getTeamMembers = asyncHandler(async (req, res) => {
  const { members, meta } = await teamService.getTeamMembers({
    actor: req.user,
    teamId: req.params.teamId,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Team members retrieved successfully',
        { members },
        meta
      )
    );
});

export const getTeamAnalytics = asyncHandler(async (req, res) => {
  const analytics = await teamService.getTeamAnalytics({
    actor: req.user,
    teamId: req.params.teamId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Team analytics retrieved successfully',
        analytics
      )
    );
});

export const deleteTeam = asyncHandler(async (req, res) => {
  await teamService.deleteTeam({
    actor: req.user,
    teamId: req.params.teamId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Team deleted successfully'));
});
