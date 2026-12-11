import { HTTP_STATUS } from '../constants/httpStatus.js';
import * as auditLogService from '../services/auditLog.service.js';
import * as notificationService from '../services/notification.service.js';
import * as reportService from '../services/report.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { notifications, unreadCount, meta } =
    await notificationService.listMyNotifications({
      actor: req.user,
      query: req.query,
    });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Notifications retrieved successfully',
        { notifications, unreadCount },
        meta
      )
    );
});

export const getUnreadNotificationCount = asyncHandler(async (req, res) => {
  const result = await notificationService.getUnreadCount({ actor: req.user });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Unread notification count retrieved',
        result
      )
    );
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationRead({
    actor: req.user,
    notificationId: req.params.notificationId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(HTTP_STATUS.OK, 'Notification marked as read', {
        notification,
      })
    );
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead({
    actor: req.user,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'All notifications marked as read',
        result
      )
    );
});

export const deleteNotification = asyncHandler(async (req, res) => {
  await notificationService.deleteNotification({
    actor: req.user,
    notificationId: req.params.notificationId,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, 'Notification deleted successfully'));
});

export const getOverviewReport = asyncHandler(async (req, res) => {
  const report = await reportService.getOrganizationOverviewReport({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Overview report generated successfully',
        report
      )
    );
});

export const getBranchReport = asyncHandler(async (req, res) => {
  const { branches, meta } = await reportService.getBranchComparisonReport({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Branch comparison report generated successfully',
        { branches },
        meta
      )
    );
});

export const getTeamReport = asyncHandler(async (req, res) => {
  const { teams, meta } = await reportService.getTeamPerformanceReport({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Team performance report generated successfully',
        { teams },
        meta
      )
    );
});

export const getEmployeeReport = asyncHandler(async (req, res) => {
  const { employees, meta } =
    await reportService.getEmployeePerformanceReport({
      actor: req.user,
      query: req.query,
    });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Employee performance report generated successfully',
        { employees },
        meta
      )
    );
});

export const exportReportCsv = asyncHandler(async (req, res) => {
  const { filename, csvContent } = await reportService.exportReportCsv({
    actor: req.user,
    query: req.query,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: req.user.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'REPORT_EXPORTED',
    entityType: 'Report',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { reportType: req.query.reportType || 'employees' },
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(HTTP_STATUS.OK).send(csvContent);
});

export const exportReportExcel = asyncHandler(async (req, res) => {
  const { filename, buffer } = await reportService.exportReportExcel({
    actor: req.user,
    query: req.query,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: req.user.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'REPORT_EXPORTED',
    entityType: 'Report',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { format: 'xlsx', reportType: req.query.reportType || 'employees' },
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(HTTP_STATUS.OK).send(buffer);
});

export const exportReportPdf = asyncHandler(async (req, res) => {
  const { filename, buffer } = await reportService.exportReportPdf({
    actor: req.user,
    query: req.query,
  });

  await auditLogService.recordAuditLog({
    organizationId: req.user.organizationId,
    branchId: req.user.branchId || null,
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'REPORT_EXPORTED',
    entityType: 'Report',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    metadata: { format: 'pdf', reportType: req.query.reportType || 'employees' },
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(HTTP_STATUS.OK).send(buffer);
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { logs, meta } = await auditLogService.listAuditLogs({
    actor: req.user,
    query: req.query,
  });

  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        'Audit logs retrieved successfully',
        { logs },
        meta
      )
    );
});
