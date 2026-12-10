import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as performanceAnalyticsService from '../services/analytics/performanceAnalytics.service.js';
import * as predictiveLeadService from '../services/analytics/predictiveLead.service.js';
import * as conversationService from '../services/conversation/conversationIntelligence.service.js';
import * as customerMemoryService from '../services/customerMemory.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const queueCallAnalysis = asyncHandler(async (req, res) => {
  const result = await conversationService.queueCallAnalysis({
    actor: req.user,
    callId: req.params.callId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        result.alreadyCompleted
          ? 'Call analysis already completed'
          : 'Call analysis queued successfully',
        result
      )
    );
});

export const getCallAnalysis = asyncHandler(async (req, res) => {
  const analysis = await conversationService.getCallAnalysisByCallId({
    actor: req.user,
    callId: req.params.callId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Call analysis retrieved successfully', {
        analysis,
      })
    );
});

export const listCallAnalyses = asyncHandler(async (req, res) => {
  const { analyses, meta } = await conversationService.listCallAnalyses({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Call analyses retrieved successfully',
        { analyses },
        meta
      )
    );
});

export const getPreCallBrief = asyncHandler(async (req, res) => {
  const brief = await customerMemoryService.getPreCallBrief({
    actor: req.user,
    customerId: req.params.customerId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Customer pre-call memory retrieved successfully',
        brief
      )
    );
});

export const correctCustomerMemory = asyncHandler(async (req, res) => {
  const memory = await customerMemoryService.correctCustomerMemory({
    actor: req.user,
    customerId: req.params.customerId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Customer memory correction recorded successfully',
        { memory }
      )
    );
});

export const getMyPerformanceDashboard = asyncHandler(async (req, res) => {
  const dashboard = await performanceAnalyticsService.getEmployeeDashboard({
    actor: req.user,
    targetUserId: req.user._id.toString(),
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee performance analytics retrieved successfully',
        dashboard
      )
    );
});

export const getEmployeeDashboard = asyncHandler(async (req, res) => {
  const dashboard = await performanceAnalyticsService.getEmployeeDashboard({
    actor: req.user,
    targetUserId: req.params.employeeId,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee performance analytics retrieved successfully',
        dashboard
      )
    );
});

export const getManagementAnalytics = asyncHandler(async (req, res) => {
  const dashboard = await performanceAnalyticsService.getBranchOrOrgDashboard({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Management performance analytics retrieved successfully',
        dashboard
      )
    );
});

export const evaluateLeadIntelligence = asyncHandler(async (req, res) => {
  const result = await predictiveLeadService.evaluateLeadIntelligence({
    actor: req.user,
    leadId: req.params.leadId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Lead intelligence score calculated successfully',
        result
      )
    );
});

export const listLeadIntelligence = asyncHandler(async (req, res) => {
  const result = await predictiveLeadService.listPrioritizedLeads({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Prioritized leads retrieved successfully',
        result
      )
    );
});
