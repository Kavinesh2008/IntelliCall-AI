import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { TASK_STATUS } from '../constants/task.js';
import { Call } from '../models/Call.model.js';
import { Customer } from '../models/Customer.model.js';
import { Lead } from '../models/Lead.model.js';
import { Task } from '../models/Task.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';

const USER_PUBLIC_FIELDS = 'employeeId fullName email role';

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to manage tasks'
    );
  }
  return actor.organizationId;
};

const ensureTaskAccess = (actor, task) => {
  const orgId = ensureActorOrg(actor);
  if (String(task.organizationId) !== String(orgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization task access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (
    actor.branchId &&
    task.branchId &&
    String(actor.branchId) !== String(task.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch task access is forbidden'
    );
  }

  if (
    (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) &&
    String(task.assignedTo) !== String(actor._id) &&
    String(task.createdBy) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: you can only access your own assigned tasks'
    );
  }
};

export const createTask = async ({ actor, payload }) => {
  const organizationId = ensureActorOrg(actor);
  const assignedTo = payload.assignedTo || actor._id;

  if (
    (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) &&
    String(assignedTo) !== String(actor._id)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'You can only create tasks assigned to yourself'
    );
  }

  const assignee = await User.findById(assignedTo);
  if (
    !assignee ||
    String(assignee.organizationId) !== String(organizationId) ||
    assignee.status !== ACCOUNT_STATUS.ACTIVE
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assignee must be an active employee in the same organization'
    );
  }

  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.branchId &&
    assignee.branchId &&
    String(actor.branchId) !== String(assignee.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot assign tasks to employees in another branch'
    );
  }

  const targetBranchId = assignee.branchId || actor.branchId || null;

  if (payload.relatedLeadId) {
    const lead = await Lead.findById(payload.relatedLeadId);
    if (!lead) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Related lead not found');
    }
    if (String(lead.organizationId) !== String(organizationId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot link a lead from another organization'
      );
    }
    if (targetBranchId && String(lead.branchId) !== String(targetBranchId)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Related lead belongs to a different branch'
      );
    }
  }

  if (payload.relatedCustomerId) {
    const customer = await Customer.findById(payload.relatedCustomerId);
    if (!customer) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Related customer not found');
    }
    if (String(customer.organizationId) !== String(organizationId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot link a customer from another organization'
      );
    }
    if (
      targetBranchId &&
      String(customer.branchId) !== String(targetBranchId)
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Related customer belongs to a different branch'
      );
    }
  }

  if (payload.relatedCallId) {
    const call = await Call.findById(payload.relatedCallId);
    if (!call) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Related call not found');
    }
    if (String(call.organizationId) !== String(organizationId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot link a call from another organization'
      );
    }
    if (targetBranchId && String(call.branchId) !== String(targetBranchId)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Related call belongs to a different branch'
      );
    }
  }

  const task = await Task.create({
    organizationId,
    branchId: targetBranchId,
    assignedTo: assignee._id,
    createdBy: actor._id,
    relatedLeadId: payload.relatedLeadId || null,
    relatedCustomerId: payload.relatedCustomerId || null,
    relatedCallId: payload.relatedCallId || null,
    title: payload.title,
    description: payload.description || null,
    priority: payload.priority,
    dueDate: payload.dueDate,
  });

  return Task.findById(task._id).populate('assignedTo', USER_PUBLIC_FIELDS);
};

export const listTasks = async ({ actor, query }) => {
  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);
  const filter = { organizationId };

  if (actor.role === ROLES.SUPER_ADMIN) {
    if (query.branchId) filter.branchId = query.branchId;
  } else {
    if (actor.branchId) {
      if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: cross-branch task access is forbidden'
        );
      }
      filter.branchId = actor.branchId;
    }
  }

  if (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) {
    filter.assignedTo = actor._id;
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.overdueOnly) {
    filter.status = { $in: [TASK_STATUS.TODO, TASK_STATUS.IN_PROGRESS, TASK_STATUS.OVERDUE] };
    filter.dueDate = { $lt: new Date() };
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const sortField = query.sortBy || 'dueDate';
  const sortDirection = query.sortOrder === 'desc' ? -1 : 1;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getTaskById = async ({ actor, taskId }) => {
  const task = await Task.findById(taskId).populate(
    'assignedTo',
    USER_PUBLIC_FIELDS
  );
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }
  ensureTaskAccess(actor, task);
  return task;
};

export const updateTask = async ({ actor, taskId, payload }) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }
  ensureTaskAccess(actor, task);

  if (payload.assignedTo !== undefined) {
    if (actor.role === ROLES.TELECALLER || actor.role === ROLES.EMPLOYEE) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'You do not have permission to reassign tasks'
      );
    }
    const assignee = await User.findById(payload.assignedTo);
    if (
      !assignee ||
      String(assignee.organizationId) !== String(task.organizationId) ||
      assignee.status !== ACCOUNT_STATUS.ACTIVE
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'New assignee must be an active employee in the same organization'
      );
    }
    task.assignedTo = assignee._id;
  }

  if (payload.title !== undefined) task.title = payload.title;
  if (payload.description !== undefined) task.description = payload.description;
  if (payload.priority !== undefined) task.priority = payload.priority;
  if (payload.dueDate !== undefined) task.dueDate = payload.dueDate;
  if (payload.status !== undefined) {
    task.status = payload.status;
    task.completedAt =
      payload.status === TASK_STATUS.COMPLETED ? new Date() : null;
  }

  await task.save();
  return Task.findById(task._id).populate('assignedTo', USER_PUBLIC_FIELDS);
};

export const addTaskComment = async ({ actor, taskId, content }) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }
  ensureTaskAccess(actor, task);

  task.comments.push({ content, authorId: actor._id });
  await task.save();
  return task;
};
