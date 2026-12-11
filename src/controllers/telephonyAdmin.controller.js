import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as telephonyConfigService from '../services/telephonyConfig.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getTelephonyConfig = asyncHandler(async (req, res) => {
  const config = await telephonyConfigService.getCentralTelephonyConfig({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Central telephony configuration retrieved',
        { config }
      )
    );
});

export const updateTelephonyConfig = asyncHandler(async (req, res) => {
  const config = await telephonyConfigService.updateCentralTelephonyConfig({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Central telephony configuration updated successfully',
        { config }
      )
    );
});

export const updateCentralNumbers = asyncHandler(async (req, res) => {
  const result = await telephonyConfigService.updateCentralNumbers({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Central inbound/outbound virtual numbers updated successfully',
        result
      )
    );
});

export const testAsteriskConnection = asyncHandler(async (req, res) => {
  const result = await telephonyConfigService.testAsteriskConnectivity({
    actor: req.user,
    payload: req.body || {},
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        result.connected
          ? 'Asterisk ARI connection verified'
          : 'Asterisk ARI connection check finished (not connected)',
        result
      )
    );
});

export const getPublicCentralSummary = asyncHandler(async (req, res) => {
  const summary = await telephonyConfigService.getPublicCentralSummary({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Organization telephony summary retrieved',
        summary
      )
    );
});

export const listExtensions = asyncHandler(async (req, res) => {
  const { extensions, meta } = await telephonyConfigService.listExtensions({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Extensions retrieved successfully',
        { extensions },
        meta
      )
    );
});

export const assignExtension = asyncHandler(async (req, res) => {
  const extension = await telephonyConfigService.assignEmployeeExtension({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Employee extension assigned successfully',
        { extension }
      )
    );
});

export const deactivateExtension = asyncHandler(async (req, res) => {
  const extension = await telephonyConfigService.deactivateExtension({
    actor: req.user,
    extensionId: req.params.extensionId,
    reason: req.body?.reason,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Extension deactivated successfully',
        { extension }
      )
    );
});

export const getMyExtension = asyncHandler(async (req, res) => {
  const credentials = await telephonyConfigService.getMyExtensionCredentials({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee WebRTC extension details retrieved',
        credentials
      )
    );
});

export const generatePjsipConfig = asyncHandler(async (req, res) => {
  const result = await telephonyConfigService.generateAsteriskPjsipConfig({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Asterisk PJSIP endpoint configuration generated',
        result
      )
    );
});
