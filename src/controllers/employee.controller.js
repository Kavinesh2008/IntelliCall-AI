import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as auditLogService from '../services/auditLog.service.js';
import * as employeeService from '../services/employee.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployee({
    actor: req.user,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        'Employee account created successfully',
        { employee }
      )
    );
});

export const listEmployees = asyncHandler(async (req, res) => {
  const { employees, meta } = await employeeService.listEmployees({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employees retrieved successfully',
        { employees },
        meta
      )
    );
});

export const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await employeeService.getEmployeeById({
    actor: req.user,
    employeeId: req.params.employeeId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee retrieved successfully', {
        employee,
      })
    );
});

export const updateEmployeeProfile = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployeeProfile({
    actor: req.user,
    employeeId: req.params.employeeId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee profile updated successfully', {
        employee,
      })
    );
});

export const assignEmployeeBranch = asyncHandler(async (req, res) => {
  const employee = await employeeService.assignEmployeeBranch({
    actor: req.user,
    employeeId: req.params.employeeId,
    branchId: req.body.branchId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee branch updated successfully', {
        employee,
      })
    );
});

export const assignEmployeeTeam = asyncHandler(async (req, res) => {
  const employee = await employeeService.assignEmployeeTeam({
    actor: req.user,
    employeeId: req.params.employeeId,
    teamId: req.body.teamId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee team updated successfully', {
        employee,
      })
    );
});

export const changeEmployeeRole = asyncHandler(async (req, res) => {
  const employee = await employeeService.changeEmployeeRole({
    actor: req.user,
    employeeId: req.params.employeeId,
    role: req.body.role,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: employee.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'EMPLOYEE_ROLE_CHANGED',
    entityType: 'User',
    entityId: employee.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { newRole: req.body.role },
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee role updated successfully. User must re-authenticate.',
        { employee }
      )
    );
});

export const updateEmployeeStatus = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployeeStatus({
    actor: req.user,
    employeeId: req.params.employeeId,
    status: req.body.status,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: employee.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'EMPLOYEE_STATUS_CHANGED',
    entityType: 'User',
    entityId: employee.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { newStatus: req.body.status },
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Employee status updated successfully', {
        employee,
      })
    );
});

export const updateEmployeeWorkStatus = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployeeWorkStatus({
    actor: req.user,
    employeeId: req.params.employeeId,
    payload: req.body,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee work status updated successfully',
        { employee }
      )
    );
});

export const getEmployeeStats = asyncHandler(async (req, res) => {
  const result = await employeeService.getEmployeeStats({
    actor: req.user,
    employeeId: req.params.employeeId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee statistics retrieved successfully',
        result
      )
    );
});

export const resetEmployeePassword = asyncHandler(async (req, res) => {
  const employee = await employeeService.resetEmployeePassword({
    actor: req.user,
    employeeId: req.params.employeeId,
    newPassword: req.body.newPassword,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: employee.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'EMPLOYEE_PASSWORD_RESET',
    entityType: 'User',
    entityId: employee.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee credentials reset successfully. User must log in again.',
        { employee }
      )
    );
});

export const resendInvitation = asyncHandler(async (req, res) => {
  const result = await employeeService.resendEmployeeInvitation({
    actor: req.user,
    employeeId: req.params.employeeId,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: result.user.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'EMPLOYEE_INVITATION_RESENT',
    entityType: 'User',
    entityId: result.user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        result.invitationDelivery?.sent
          ? 'Invitation resent successfully.'
          : 'Invitation token refreshed, but email delivery is not configured.',
        result
      )
    );
});
