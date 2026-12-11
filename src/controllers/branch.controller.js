import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as branchService from '../services/branch.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createBranch = asyncHandler(async (req, res) => {
  const branch = await branchService.createBranch({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Branch created successfully',
        { branch }
      )
    );
});

export const listBranches = asyncHandler(async (req, res) => {
  const { branches, meta } = await branchService.listBranches({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Branches retrieved successfully',
        { branches },
        meta
      )
    );
});

export const getBranchById = asyncHandler(async (req, res) => {
  const branch = await branchService.getBranchById({
    actor: req.user,
    branchId: req.params.branchId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch retrieved successfully', { branch })
    );
});

export const updateBranch = asyncHandler(async (req, res) => {
  const branch = await branchService.updateBranch({
    actor: req.user,
    branchId: req.params.branchId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch updated successfully', { branch })
    );
});

export const updateBranchSettings = asyncHandler(async (req, res) => {
  const branch = await branchService.updateBranchSettings({
    actor: req.user,
    branchId: req.params.branchId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch settings updated successfully', {
        branch,
      })
    );
});

export const updateBranchStatus = asyncHandler(async (req, res) => {
  const branch = await branchService.updateBranchStatus({
    actor: req.user,
    branchId: req.params.branchId,
    status: req.body.status,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch status updated successfully', {
        branch,
      })
    );
});

export const assignBranchManager = asyncHandler(async (req, res) => {
  const branch = await branchService.assignBranchManager({
    actor: req.user,
    branchId: req.params.branchId,
    managerId: req.body.managerId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Branch manager updated successfully', {
        branch,
      })
    );
});

export const assignBranchAdmin = asyncHandler(async (req, res) => {
  const branch = await branchService.assignBranchAdmin({
    actor: req.user,
    branchId: req.params.branchId,
    adminId: req.body.adminId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Branch administrator updated successfully',
        { branch }
      )
    );
});

export const getBranchOverview = asyncHandler(async (req, res) => {
  const overview = await branchService.getBranchOverview({
    actor: req.user,
    branchId: req.params.branchId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Branch overview retrieved successfully',
        overview
      )
    );
});

export const deleteBranch = asyncHandler(async (req, res) => {
  await branchService.deleteBranch({
    actor: req.user,
    branchId: req.params.branchId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Branch deleted successfully'));
});
