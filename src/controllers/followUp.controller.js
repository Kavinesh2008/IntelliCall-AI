import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as followUpService from '../services/followUp.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createFollowUp = asyncHandler(async (req, res) => {
  const result = await followUpService.createFollowUp({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(result.duplicate ? HTTP_STATUS.OK : HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        result.duplicate ? HTTP_STATUS.OK : HTTP_STATUS.CREATED,
        result.duplicate
          ? 'Follow-up already exists for this idempotency key'
          : 'Follow-up scheduled successfully',
        result
      )
    );
});

export const listFollowUps = asyncHandler(async (req, res) => {
  const { followUps, meta } = await followUpService.listFollowUps({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Follow-ups retrieved successfully',
        { followUps },
        meta
      )
    );
});

export const completeFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.completeFollowUp({
    actor: req.user,
    followUpId: req.params.followUpId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Follow-up completed successfully', {
        followUp,
      })
    );
});

export const rescheduleFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.rescheduleFollowUp({
    actor: req.user,
    followUpId: req.params.followUpId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Follow-up rescheduled successfully', {
        followUp,
      })
    );
});

export const escalateFollowUp = asyncHandler(async (req, res) => {
  const followUp = await followUpService.escalateFollowUp({
    actor: req.user,
    followUpId: req.params.followUpId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Follow-up escalated successfully', {
        followUp,
      })
    );
});
