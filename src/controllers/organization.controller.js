import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as auditLogService from '../services/auditLog.service.js';
import * as organizationService from '../services/organization.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createOrganization = asyncHandler(async (req, res) => {
  const result = await organizationService.createOrganization({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Organization created successfully',
        result
      )
    );
});

export const listOrganizations = asyncHandler(async (req, res) => {
  const { organizations, meta } = await organizationService.listOrganizations({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organizations retrieved successfully',
        { organizations },
        meta
      )
    );
});

export const getCurrentOrganization = asyncHandler(async (req, res) => {
  const organization = await organizationService.getCurrentOrganization({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Current organization retrieved successfully',
        { organization }
      )
    );
});

export const getOrganizationById = asyncHandler(async (req, res) => {
  const organization = await organizationService.getOrganizationById({
    actor: req.user,
    organizationId: req.params.organizationId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization retrieved successfully',
        { organization }
      )
    );
});

export const updateOrganization = asyncHandler(async (req, res) => {
  const organization = await organizationService.updateOrganization({
    actor: req.user,
    organizationId: req.params.organizationId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization updated successfully',
        { organization }
      )
    );
});

export const updateOrganizationSettings = asyncHandler(async (req, res) => {
  const organization = await organizationService.updateOrganizationSettings({
    actor: req.user,
    organizationId: req.params.organizationId,
    settings: req.body,
  });

  await auditLogService.recordAuditLog({
    organizationId: organization._id,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'ORGANIZATION_SETTINGS_UPDATED',
    entityType: 'Organization',
    entityId: organization._id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization settings updated successfully',
        { organization }
      )
    );
});

export const updateOrganizationStatus = asyncHandler(async (req, res) => {
  const organization = await organizationService.updateOrganizationStatus({
    actor: req.user,
    organizationId: req.params.organizationId,
    status: req.body.status,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization status updated successfully',
        { organization }
      )
    );
});

export const getOrganizationAnalytics = asyncHandler(async (req, res) => {
  const analytics = await organizationService.getOrganizationAnalytics({
    actor: req.user,
    organizationId: req.params.organizationId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization analytics retrieved successfully',
        analytics
      )
    );
});

export const deleteOrganization = asyncHandler(async (req, res) => {
  await organizationService.deleteOrganization({
    actor: req.user,
    organizationId: req.params.organizationId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Organization deleted successfully')
    );
});
