import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as customerService from '../services/customer.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createCustomer = asyncHandler(async (req, res) => {
  const result = await customerService.createCustomer({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Customer created successfully',
        result
      )
    );
});

export const listCustomers = asyncHandler(async (req, res) => {
  const { customers, meta } = await customerService.listCustomers({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Customers retrieved successfully',
        { customers },
        meta
      )
    );
});

export const getCustomerById = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById({
    actor: req.user,
    customerId: req.params.customerId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Customer retrieved successfully', {
        customer,
      })
    );
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer({
    actor: req.user,
    customerId: req.params.customerId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Customer updated successfully', {
        customer,
      })
    );
});

export const addCustomerNote = asyncHandler(async (req, res) => {
  const customer = await customerService.addCustomerNote({
    actor: req.user,
    customerId: req.params.customerId,
    content: req.body.content,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Customer note added successfully',
        { customer }
      )
    );
});

export const listPotentialDuplicates = asyncHandler(async (req, res) => {
  const { customers, meta } = await customerService.listPotentialDuplicates({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Potential duplicate customers retrieved successfully',
        { customers },
        meta
      )
    );
});

export const reviewPotentialDuplicate = asyncHandler(async (req, res) => {
  const customer = await customerService.reviewPotentialDuplicate({
    actor: req.user,
    customerId: req.params.customerId,
    duplicateReviewStatus: req.body.duplicateReviewStatus,
    note: req.body.note,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Duplicate review status updated successfully',
        { customer }
      )
    );
});

export const getCustomerHistory = asyncHandler(async (req, res) => {
  const history = await customerService.getCustomerHistory({
    actor: req.user,
    customerId: req.params.customerId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Customer interaction history retrieved successfully',
        history
      )
    );
});

export const importCustomersFromCsv = asyncHandler(async (req, res) => {
  const result = await customerService.importCustomersFromCsv({
    actor: req.user,
    branchId: req.query.branchId || req.body?.branchId,
    csvBuffer: req.file?.buffer,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Customer CSV import processed successfully',
        result
      )
    );
});

export const exportCustomersToCsv = asyncHandler(async (req, res) => {
  const { csvContent } = await customerService.exportCustomersToCsv({
    actor: req.user,
    query: req.query,
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="intellicall-customers-export.csv"'
  );
  res.status(HTTP_STATUS.OK).send(csvContent);
});
