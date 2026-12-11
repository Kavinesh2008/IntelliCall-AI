import { HTTP_STATUS } from '../constants/httpStatus.js';
import { getTelephonyProviderStatus } from '../integrations/telephony/TelephonyFactory.js';
import * as auditLogService from '../services/auditLog.service.js';
import * as callService from '../services/call.service.js';
import * as followUpService from '../services/followUp.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const initiateCall = asyncHandler(async (req, res) => {
  const call = await callService.initiateCall({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        call.isSimulated
          ? 'Simulated mock call initiated successfully'
          : 'Call initiated successfully',
        { call }
      )
    );
});

export const listCalls = asyncHandler(async (req, res) => {
  const { calls, meta } = await callService.listCalls({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Calls retrieved successfully',
        { calls },
        meta
      )
    );
});

export const getCallById = asyncHandler(async (req, res) => {
  const call = await callService.getCallById({
    actor: req.user,
    callId: req.params.callId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Call retrieved successfully', { call })
    );
});

export const simulateMockCallStatus = asyncHandler(async (req, res) => {
  const result = await callService.simulateMockCallStatus({
    actor: req.user,
    callId: req.params.callId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Simulated mock call status updated',
        result
      )
    );
});

export const syncCallStatus = asyncHandler(async (req, res) => {
  const result = await callService.syncCallStatusFromProvider({
    actor: req.user,
    callId: req.params.callId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Call status synchronized with provider',
        result
      )
    );
});

export const hangupCall = asyncHandler(async (req, res) => {
  const result = await callService.hangupCall({
    actor: req.user,
    callId: req.params.callId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Call ended', result));
});

export const toggleHoldCall = asyncHandler(async (req, res) => {
  const result = await callService.toggleHoldCall({
    actor: req.user,
    callId: req.params.callId,
    hold: req.body?.hold !== false,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Call hold state updated', result));
});

export const getRecordingAccess = asyncHandler(async (req, res) => {
  const result = await callService.getAuthorizedRecordingAccess({
    actor: req.user,
    callId: req.params.callId,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: req.user.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'RECORDING_ACCESSED',
    entityType: 'CallRecording',
    entityId: result.recording._id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { callId: req.params.callId },
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Authorized recording access token generated',
        result
      )
    );
});

export const submitCallOutcome = asyncHandler(async (req, res) => {
  const result = await followUpService.submitCallOutcome({
    actor: req.user,
    callId: req.params.callId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Call outcome recorded successfully',
        result
      )
    );
});

export const initiateInternalCall = asyncHandler(async (req, res) => {
  const call = await callService.initiateInternalCall({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Internal WebRTC extension call initiated',
        { call }
      )
    );
});

export const updateInternalCallStatus = asyncHandler(async (req, res) => {
  const result = await callService.updateInternalCallStatus({
    actor: req.user,
    callId: req.params.callId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Internal WebRTC call status updated',
        result
      )
    );
});

export const streamRecordingByToken = asyncHandler(async (req, res) => {
  const { filePath } = await callService.resolveRecordingStreamFile({
    token: req.params.token,
  });
  res.sendFile(filePath);
});

export const getTelephonyStatus = asyncHandler(async (_req, res) => {
  const status = getTelephonyProviderStatus();

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Telephony provider status retrieved',
        status
      )
    );
});

export const handleStatusWebhook = asyncHandler(async (req, res) => {
  const result = await callService.handleProviderWebhook({
    providerName: req.params.provider,
    req,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Call status webhook processed', result)
    );
});

export const handleIncomingWebhook = asyncHandler(async (req, res) => {
  const result = await callService.handleIncomingCallWebhook({
    providerName: req.params.provider,
    req,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Incoming call webhook processed', result)
    );
});
