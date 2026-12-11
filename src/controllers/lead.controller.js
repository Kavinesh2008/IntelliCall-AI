import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as leadService from '../services/lead.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(HTTP_STATUS.CREATED, 'Lead created successfully', { lead })
    );
});

export const listLeads = asyncHandler(async (req, res) => {
  const { leads, meta } = await leadService.listLeads({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Leads retrieved successfully',
        { leads },
        meta
      )
    );
});

export const getLeadById = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadById({
    actor: req.user,
    leadId: req.params.leadId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Lead retrieved successfully', { lead }));
});

export const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead({
    actor: req.user,
    leadId: req.params.leadId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Lead updated successfully', { lead }));
});

export const changeLeadStatus = asyncHandler(async (req, res) => {
  const lead = await leadService.changeLeadStatus({
    actor: req.user,
    leadId: req.params.leadId,
    status: req.body.status,
    reason: req.body.reason,
    nextFollowUpAt: req.body.nextFollowUpAt,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Lead status updated successfully', {
        lead,
      })
    );
});

export const addLeadNote = asyncHandler(async (req, res) => {
  const lead = await leadService.addLeadNote({
    actor: req.user,
    leadId: req.params.leadId,
    content: req.body.content,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(HTTP_STATUS.CREATED, 'Lead note added successfully', {
        lead,
      })
    );
});

export const getLeadTimeline = asyncHandler(async (req, res) => {
  const timeline = await leadService.getLeadTimeline({
    actor: req.user,
    leadId: req.params.leadId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Lead activity timeline retrieved successfully',
        timeline
      )
    );
});

export const previewLeadImport = asyncHandler(async (req, res) => {
  const result = await leadService.previewLeadImport({
    actor: req.user,
    fileBuffer: req.file?.buffer,
    originalName: req.file?.originalname || 'leads.csv',
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Lead spreadsheet preview generated successfully',
        result
      )
    );
});

export const importLeadsFromCsv = asyncHandler(async (req, res) => {
  const result = await leadService.importLeadsFromCsv({
    actor: req.user,
    branchId: req.query.branchId || req.body?.branchId,
    csvBuffer: req.file?.buffer,
    originalName: req.file?.originalname || 'leads.csv',
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Lead spreadsheet import processed successfully',
        result
      )
    );
});

export const archiveLead = asyncHandler(async (req, res) => {
  const lead = await leadService.archiveLead({
    actor: req.user,
    leadId: req.params.leadId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Lead archived successfully', { lead })
    );
});
