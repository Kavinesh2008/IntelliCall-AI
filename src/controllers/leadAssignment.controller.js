import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as leadAssignmentService from '../services/leadAllocation/leadAssignment.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const autoAssignLead = asyncHandler(async (req, res) => {
  const result = await leadAssignmentService.autoAssignLead({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Lead auto-assigned successfully', result)
    );
});

export const manualAssignLead = asyncHandler(async (req, res) => {
  const result = await leadAssignmentService.manualAssignLead({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Lead assigned successfully', result)
    );
});

export const bulkAssignLeads = asyncHandler(async (req, res) => {
  const result = await leadAssignmentService.bulkAssignLeads({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Bulk lead assignment processed',
        result
      )
    );
});

export const rebalanceUnassignedLeads = asyncHandler(async (req, res) => {
  const result = await leadAssignmentService.rebalanceUnassignedLeads({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Lead rebalancing completed', result)
    );
});

export const previewEligibility = asyncHandler(async (req, res) => {
  const result = await leadAssignmentService.previewEligibility({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Candidate eligibility evaluated successfully',
        result
      )
    );
});

export const getLeadAssignmentHistory = asyncHandler(async (req, res) => {
  const { assignments, meta } =
    await leadAssignmentService.getLeadAssignmentHistory({
      actor: req.user,
      leadId: req.params.leadId,
      query: req.query,
    });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Lead assignment history retrieved successfully',
        { assignments },
        meta
      )
    );
});
