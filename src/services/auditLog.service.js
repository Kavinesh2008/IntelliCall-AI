import mongoose from 'mongoose';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|apikey|authorization|recordingurl|storageref|credential/i;

/**
 * Recursively redacts sensitive fields so passwords, JWTs, API secrets,
 * and private recording pointers are never persisted in audit logs.
 */
export const redactSensitiveMetadata = (value, depth = 0) => {
  if (depth > 5 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveMetadata(item, depth + 1));
  }

  if (typeof value === 'object') {
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        cleaned[key] = '[REDACTED]';
      } else {
        cleaned[key] = redactSensitiveMetadata(val, depth + 1);
      }
    }
    return cleaned;
  }

  return value;
};

export const recordAuditLog = async ({
  organizationId = null,
  branchId = null,
  actorId,
  actorRole,
  action,
  entityType,
  entityId = null,
  ipAddress = null,
  userAgent = null,
  metadata = null,
}) => {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }

  try {
    return await AuditLog.create({
      organizationId,
      branchId,
      actorId,
      actorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      ipAddress,
      userAgent: userAgent ? String(userAgent).slice(0, 300) : null,
      metadata: redactSensitiveMetadata(metadata),
    });
  } catch (error) {
    console.error('[AUDIT_LOG_ERROR]', error.message);
    return null;
  }
};

export const listAuditLogs = async ({ actor, query }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to view audit logs'
    );
  }

  if (!actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization'
    );
  }

  const { page, limit, skip } = parsePagination(query);
  const filter = { organizationId: actor.organizationId };

  if (
    actor.role === ROLES.BRANCH_ADMIN ||
    actor.role === ROLES.BRANCH_MANAGER
  ) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Branch administrator/manager is not assigned to an authorized branch'
      );
    }
    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch audit log access is forbidden'
      );
    }
    filter.branchId = actor.branchId;
  } else if (query.branchId) {
    filter.branchId = query.branchId;
  }

  if (query.actorId) filter.actorId = query.actorId;
  if (query.action) filter.action = query.action.toUpperCase();
  if (query.entityType) filter.entityType = query.entityType;
  if (query.entityId) filter.entityId = query.entityId;
  if (query.startDate || query.endDate) {
    filter.createdAt = {};
    if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
    if (query.endDate) filter.createdAt.$lte = new Date(query.endDate);
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'employeeId fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};
