import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { BRANCH_STATUS } from '../constants/branch.js';
import {
  CUSTOMER_SOURCE,
  CUSTOMER_STATUS,
  CUSTOMER_TYPE_LIST,
  DUPLICATE_REVIEW_STATUS,
} from '../constants/customer.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ROLES } from '../constants/roles.js';
import { Branch } from '../models/Branch.model.js';
import { Customer } from '../models/Customer.model.js';
import { Organization } from '../models/Organization.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { parseCsvText, serializeToCsv } from '../utils/csv.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';
import { getPhoneMatchTail, normalizePhone } from '../utils/phone.js';

const USER_PUBLIC_FIELDS = 'employeeId fullName email role status';
const MAX_IMPORT_ROWS = 1000;
const MAX_EXPORT_ROWS = 5000;

const mergeSubdocument = (current, updates) => ({
  ...(current?.toObject ? current.toObject() : current || {}),
  ...updates,
});

const generateCustomerCode = () =>
  `CUS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access customers'
    );
  }
  return actor.organizationId;
};

const ensureCrmPermission = (actor) => {
  if (actor.role === ROLES.EMPLOYEE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Employees do not have permission to access Customer CRM'
    );
  }
};

const extractId = (val) =>
  val && val._id ? String(val._id) : val ? String(val) : null;

const ensureCustomerAccess = async (actor, customer) => {
  ensureCrmPermission(actor);
  const actorOrgId = ensureActorOrg(actor);

  if (extractId(customer.organizationId) !== extractId(actorOrgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization customer access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (!actor.branchId || extractId(actor.branchId) !== extractId(customer.branchId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch customer access is forbidden'
    );
  }

  if (
    actor.role === ROLES.TELECALLER &&
    (!customer.assignedTo ||
      extractId(customer.assignedTo) !== extractId(actor._id))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: telecallers can only access assigned customers'
    );
  }

  if (actor.role === ROLES.TEAM_LEADER && actor.teamId && customer.assignedTo) {
    const assignee = await User.findById(extractId(customer.assignedTo)).select('teamId');
    if (!assignee || extractId(assignee.teamId) !== extractId(actor.teamId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: team leaders can only access customers assigned to their team'
      );
    }
  }
};

const resolveBranchForWrite = async (actor, requestedBranchId) => {
  const organizationId = ensureActorOrg(actor);
  const organization = await Organization.findById(organizationId);
  if (!organization) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Organization not found');
  }
  if (organization.status !== ORGANIZATION_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot manage customers in an inactive or suspended organization'
    );
  }

  let resolvedBranchId = requestedBranchId;
  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an active branch'
      );
    }
    if (
      resolvedBranchId &&
      String(resolvedBranchId) !== String(actor.branchId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot create customers in another branch'
      );
    }
    resolvedBranchId = actor.branchId;
  } else if (!resolvedBranchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'branchId is required when creating a customer'
    );
  }

  const branch = await Branch.findById(resolvedBranchId);
  if (!branch) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Branch not found');
  }
  if (String(branch.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: branch belongs to another organization'
    );
  }
  if (branch.status !== BRANCH_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign customer to an inactive branch'
    );
  }

  return branch;
};

const validateAssigneeInBranch = async (
  assigneeId,
  organizationId,
  branchId
) => {
  const assignee = await User.findById(assigneeId);
  if (!assignee) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Assigned employee not found');
  }

  if (
    !assignee.organizationId ||
    String(assignee.organizationId) !== String(organizationId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot assign customer to an employee from another organization'
    );
  }

  if (!assignee.branchId || String(assignee.branchId) !== String(branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned employee must belong to the same branch as the customer'
    );
  }

  if (assignee.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign customer to an inactive or suspended employee'
    );
  }

  return assignee;
};

const detectDuplicateCustomers = async ({
  organizationId,
  normalizedPhone,
  normalizedAlternatePhone,
  email,
  excludeCustomerId = null,
}) => {
  const baseExclude = excludeCustomerId
    ? { _id: { $ne: excludeCustomerId } }
    : {};

  const exactMatch = await Customer.findOne({
    organizationId,
    normalizedPhone,
    ...baseExclude,
  });

  if (exactMatch) {
    return { exactMatch, potentialMatch: exactMatch };
  }

  const orConditions = [];
  if (email) {
    orConditions.push({ email: email.toLowerCase() });
  }
  if (normalizedAlternatePhone) {
    orConditions.push({ normalizedPhone: normalizedAlternatePhone });
    orConditions.push({ normalizedAlternatePhone });
  }
  const tail = getPhoneMatchTail(normalizedPhone);
  if (tail && tail.length >= 10) {
    orConditions.push({
      normalizedPhone: new RegExp(`${escapeRegex(tail)}$`),
    });
  }

  if (orConditions.length === 0) {
    return { exactMatch: null, potentialMatch: null };
  }

  const potentialMatch = await Customer.findOne({
    organizationId,
    ...baseExclude,
    $or: orConditions,
  }).select('_id customerCode name primaryPhone email');

  return { exactMatch: null, potentialMatch };
};

export const createCustomer = async ({ actor, payload }) => {
  ensureCrmPermission(actor);
  const organizationId = ensureActorOrg(actor);
  const branch = await resolveBranchForWrite(actor, payload.branchId);

  let assignedTo = payload.assignedTo ?? null;
  if (actor.role === ROLES.TELECALLER) {
    if (assignedTo && String(assignedTo) !== String(actor._id)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Telecallers cannot assign customers to other employees'
      );
    }
    assignedTo = actor._id;
  } else if (assignedTo) {
    await validateAssigneeInBranch(assignedTo, organizationId, branch._id);
  }

  const normalizedPhone = normalizePhone(payload.primaryPhone);
  if (!normalizedPhone || normalizedPhone.replace(/\D/g, '').length < 7) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Primary phone number must contain at least 7 digits'
    );
  }

  const normalizedAlternatePhone = payload.alternatePhone
    ? normalizePhone(payload.alternatePhone)
    : null;

  const { exactMatch, potentialMatch } = await detectDuplicateCustomers({
    organizationId,
    normalizedPhone,
    normalizedAlternatePhone,
    email: payload.email || null,
  });

  if (exactMatch) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Customer with phone '${payload.primaryPhone}' already exists (${exactMatch.customerCode})`
    );
  }

  const initialTimeline = [
    {
      type: 'CUSTOMER_CREATED',
      summary: 'Customer record created',
      actorId: actor._id,
      metadata: { source: payload.source || CUSTOMER_SOURCE.MANUAL },
    },
  ];

  const initialNotes = [];
  if (payload.initialNote) {
    initialNotes.push({
      content: payload.initialNote,
      createdBy: actor._id,
    });
    initialTimeline.push({
      type: 'NOTE_ADDED',
      summary: 'Initial customer note added',
      actorId: actor._id,
    });
  }

  if (potentialMatch) {
    initialTimeline.push({
      type: 'POTENTIAL_DUPLICATE_FLAGGED',
      summary: `Flagged as potential duplicate of ${potentialMatch.customerCode}`,
      actorId: actor._id,
      metadata: { matchedCustomerId: potentialMatch._id.toString() },
    });
  }

  const customer = await Customer.create({
    customerCode: generateCustomerCode(),
    organizationId,
    branchId: branch._id,
    assignedTo,
    name: payload.name,
    primaryPhone: payload.primaryPhone,
    normalizedPhone,
    alternatePhone: payload.alternatePhone || null,
    normalizedAlternatePhone,
    email: payload.email || null,
    company: payload.company || null,
    location: payload.location || null,
    address: payload.address || {},
    source: payload.source || CUSTOMER_SOURCE.MANUAL,
    customerType: payload.customerType,
    tags: payload.tags || [],
    preferences: payload.preferences || {},
    notes: initialNotes,
    status: CUSTOMER_STATUS.ACTIVE,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: CUSTOMER_STATUS.ACTIVE,
        changedBy: actor._id,
        reason: 'Initial record creation',
      },
    ],
    timeline: initialTimeline,
    potentialDuplicateOf: potentialMatch ? potentialMatch._id : null,
    duplicateReviewStatus: potentialMatch
      ? DUPLICATE_REVIEW_STATUS.FLAGGED
      : DUPLICATE_REVIEW_STATUS.NONE,
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  const populated = await Customer.findById(customer._id)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .populate('potentialDuplicateOf', 'customerCode name primaryPhone email');

  return {
    customer: populated,
    duplicateWarning: potentialMatch
      ? {
          message:
            'Potential duplicate customer detected and flagged for manual review (not merged).',
          matchedCustomer: potentialMatch,
        }
      : null,
  };
};

const buildCustomerListFilter = async (actor, query) => {
  ensureCrmPermission(actor);
  const organizationId = ensureActorOrg(actor);
  const filter = { organizationId };

  if (actor.role === ROLES.SUPER_ADMIN) {
    if (query.branchId) {
      filter.branchId = query.branchId;
    }
  } else {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User is not assigned to an authorized branch'
      );
    }
    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cross-branch customer access is forbidden'
      );
    }
    filter.branchId = actor.branchId;
  }

  if (actor.role === ROLES.TELECALLER) {
    filter.assignedTo = actor._id;
  } else if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
    const teamMemberIds = await User.find({
      organizationId,
      teamId: actor.teamId,
    }).distinct('_id');

    if (query.assignedTo) {
      const isTeamMember = teamMemberIds.some(
        (memberId) => String(memberId) === String(query.assignedTo)
      );
      if (!isTeamMember) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: team leaders can only filter customers assigned to their team'
        );
      }
      filter.assignedTo = query.assignedTo;
    } else {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [{ assignedTo: null }, { assignedTo: { $in: teamMemberIds } }],
        },
      ];
    }
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.status) filter.status = query.status;
  if (query.customerType) filter.customerType = query.customerType;
  if (query.source) filter.source = query.source;
  if (query.tag) filter.tags = query.tag;
  if (query.duplicateReviewStatus) {
    filter.duplicateReviewStatus = query.duplicateReviewStatus;
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { name: regex },
      { primaryPhone: regex },
      { alternatePhone: regex },
      { email: regex },
      { company: regex },
      { customerCode: regex },
      { location: regex },
    ];
  }

  return filter;
};

export const listCustomers = async ({ actor, query }) => {
  const filter = await buildCustomerListFilter(actor, query);
  const { page, limit, skip } = parsePagination(query);

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [customers, total] = await Promise.all([
    Customer.find(filter)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Customer.countDocuments(filter),
  ]);

  return {
    customers,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getCustomerById = async ({ actor, customerId }) => {
  const customer = await Customer.findById(customerId)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .populate('potentialDuplicateOf', 'customerCode name primaryPhone email');

  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  await ensureCustomerAccess(actor, customer);
  return customer;
};

export const updateCustomer = async ({ actor, customerId, payload }) => {
  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  await ensureCustomerAccess(actor, customer);

  if (payload.assignedTo !== undefined) {
    if (actor.role === ROLES.TELECALLER) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Telecallers cannot reassign customers'
      );
    }
    if (payload.assignedTo) {
      await validateAssigneeInBranch(
        payload.assignedTo,
        customer.organizationId,
        customer.branchId
      );
    }
    if (String(customer.assignedTo || '') !== String(payload.assignedTo || '')) {
      customer.assignedTo = payload.assignedTo;
      customer.timeline.push({
        type: 'CUSTOMER_REASSIGNED',
        summary: payload.assignedTo
          ? 'Customer assigned employee updated'
          : 'Customer unassigned',
        actorId: actor._id,
        metadata: { assignedTo: payload.assignedTo },
      });
    }
  }

  if (payload.primaryPhone !== undefined) {
    const normalizedPhone = normalizePhone(payload.primaryPhone);
    if (!normalizedPhone || normalizedPhone.replace(/\D/g, '').length < 7) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Primary phone number must contain at least 7 digits'
      );
    }
    if (normalizedPhone !== customer.normalizedPhone) {
      const existing = await Customer.findOne({
        organizationId: customer.organizationId,
        normalizedPhone,
        _id: { $ne: customer._id },
      });
      if (existing) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          `Another customer (${existing.customerCode}) already uses this phone number`
        );
      }
      customer.primaryPhone = payload.primaryPhone;
      customer.normalizedPhone = normalizedPhone;
    }
  }

  if (payload.alternatePhone !== undefined) {
    customer.alternatePhone = payload.alternatePhone || null;
    customer.normalizedAlternatePhone = payload.alternatePhone
      ? normalizePhone(payload.alternatePhone)
      : null;
  }

  if (payload.name !== undefined) customer.name = payload.name;
  if (payload.email !== undefined) customer.email = payload.email || null;
  if (payload.company !== undefined) customer.company = payload.company;
  if (payload.location !== undefined) customer.location = payload.location;
  if (payload.source !== undefined) customer.source = payload.source;
  if (payload.customerType !== undefined) {
    customer.customerType = payload.customerType;
  }
  if (payload.tags !== undefined) customer.tags = payload.tags;
  if (payload.address !== undefined) {
    customer.address = mergeSubdocument(customer.address, payload.address);
  }
  if (payload.preferences !== undefined) {
    customer.preferences = mergeSubdocument(
      customer.preferences,
      payload.preferences
    );
  }

  if (payload.status !== undefined && payload.status !== customer.status) {
    const previousStatus = customer.status;
    customer.status = payload.status;
    customer.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: payload.status,
      changedBy: actor._id,
      reason: payload.statusReason || null,
    });
    customer.timeline.push({
      type: 'STATUS_CHANGED',
      summary: `Customer status changed from ${previousStatus} to ${payload.status}`,
      actorId: actor._id,
      metadata: {
        fromStatus: previousStatus,
        toStatus: payload.status,
        reason: payload.statusReason || null,
      },
    });
  } else {
    customer.timeline.push({
      type: 'CUSTOMER_UPDATED',
      summary: 'Customer profile updated',
      actorId: actor._id,
    });
  }

  customer.updatedBy = actor._id;
  await customer.save();

  return Customer.findById(customer._id)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .populate('potentialDuplicateOf', 'customerCode name primaryPhone email');
};

export const addCustomerNote = async ({ actor, customerId, content }) => {
  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  await ensureCustomerAccess(actor, customer);

  customer.notes.push({
    content,
    createdBy: actor._id,
  });
  customer.timeline.push({
    type: 'NOTE_ADDED',
    summary: content.slice(0, 140),
    actorId: actor._id,
  });
  customer.updatedBy = actor._id;
  await customer.save();

  return customer;
};

export const listPotentialDuplicates = async ({ actor, query }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to review duplicate customers'
    );
  }

  const filter = await buildCustomerListFilter(actor, {
    ...query,
    duplicateReviewStatus: DUPLICATE_REVIEW_STATUS.FLAGGED,
  });
  const { page, limit, skip } = parsePagination(query);

  const [customers, total] = await Promise.all([
    Customer.find(filter)
      .populate('potentialDuplicateOf', 'customerCode name primaryPhone email')
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Customer.countDocuments(filter),
  ]);

  return {
    customers,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const reviewPotentialDuplicate = async ({
  actor,
  customerId,
  duplicateReviewStatus,
  note,
}) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to review duplicate customers'
    );
  }

  const customer = await Customer.findById(customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  await ensureCustomerAccess(actor, customer);

  customer.duplicateReviewStatus = duplicateReviewStatus;
  customer.timeline.push({
    type: 'DUPLICATE_REVIEWED',
    summary: `Duplicate review status updated to ${duplicateReviewStatus}`,
    actorId: actor._id,
    metadata: { note: note || null },
  });
  if (note) {
    customer.notes.push({ content: `[Duplicate Review] ${note}`, createdBy: actor._id });
  }
  customer.updatedBy = actor._id;
  await customer.save();

  return customer;
};

const fetchRelatedRecordsIfModelExists = async (modelName, filter, sort) => {
  const model = mongoose.models[modelName];
  if (!model) {
    return [];
  }
  return model.find(filter).sort(sort).limit(50);
};

export const getCustomerHistory = async ({ actor, customerId }) => {
  const customer = await Customer.findById(customerId)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .populate('potentialDuplicateOf', 'customerCode name primaryPhone email');

  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }

  await ensureCustomerAccess(actor, customer);

  const relatedFilter = {
    organizationId: customer.organizationId,
    customerId: customer._id,
  };

  const [leads, calls, followUps] = await Promise.all([
    fetchRelatedRecordsIfModelExists('Lead', relatedFilter, { createdAt: -1 }),
    fetchRelatedRecordsIfModelExists('Call', relatedFilter, { createdAt: -1 }),
    fetchRelatedRecordsIfModelExists('FollowUp', relatedFilter, {
      scheduledAt: -1,
    }),
  ]);

  return {
    customer: {
      id: customer._id.toString(),
      customerCode: customer.customerCode,
      name: customer.name,
      primaryPhone: customer.primaryPhone,
      email: customer.email,
      status: customer.status,
      duplicateReviewStatus: customer.duplicateReviewStatus,
      potentialDuplicateOf: customer.potentialDuplicateOf || null,
    },
    notes: [...customer.notes].reverse(),
    statusHistory: [...customer.statusHistory].reverse(),
    timeline: [...customer.timeline].reverse(),
    associatedRecords: {
      leads,
      calls,
      followUps,
    },
  };
};

export const importCustomersFromCsv = async ({
  actor,
  branchId,
  csvBuffer,
}) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to import customers'
    );
  }

  if (!csvBuffer || csvBuffer.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'CSV file is empty');
  }

  const organizationId = ensureActorOrg(actor);
  const branch = await resolveBranchForWrite(actor, branchId);

  const rows = parseCsvText(csvBuffer.toString('utf8'));
  if (rows.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'CSV file must include a header row and at least one data row'
    );
  }

  if (rows.length > MAX_IMPORT_ROWS) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `CSV import is limited to ${MAX_IMPORT_ROWS} rows per upload`
    );
  }

  let importedCount = 0;
  let skippedDuplicatesCount = 0;
  let flaggedDuplicatesCount = 0;
  const errors = [];
  const seenPhonesInBatch = new Set();

  for (const row of rows) {
    const rowNumber = row.__rowNumber;
    const name = (row.name || row.fullName || '').trim();
    const rawPhone = (row.primaryPhone || row.phone || '').trim();
    const email = (row.email || '').trim().toLowerCase() || null;

    if (name.length < 2) {
      errors.push({ row: rowNumber, message: 'Customer name is required (min 2 chars)' });
      continue;
    }

    const normalized = normalizePhone(rawPhone);
    if (!normalized || normalized.replace(/\D/g, '').length < 7) {
      errors.push({ row: rowNumber, message: 'Valid primaryPhone is required' });
      continue;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push({ row: rowNumber, message: `Invalid email address: ${email}` });
      continue;
    }

    if (seenPhonesInBatch.has(normalized)) {
      skippedDuplicatesCount += 1;
      continue;
    }

    const { exactMatch, potentialMatch } = await detectDuplicateCustomers({
      organizationId,
      normalizedPhone: normalized,
      normalizedAlternatePhone: row.alternatePhone
        ? normalizePhone(row.alternatePhone)
        : null,
      email,
    });

    if (exactMatch) {
      skippedDuplicatesCount += 1;
      continue;
    }

    const rawType = (row.customerType || '').trim().toUpperCase();
    const customerType = CUSTOMER_TYPE_LIST.includes(rawType)
      ? rawType
      : undefined;

    const tags = row.tags
      ? row.tags
          .split('|')
          .map((t) => t.trim().toUpperCase())
          .filter(Boolean)
          .slice(0, 25)
      : [];

    await Customer.create({
      customerCode: generateCustomerCode(),
      organizationId,
      branchId: branch._id,
      name,
      primaryPhone: rawPhone,
      normalizedPhone: normalized,
      alternatePhone: row.alternatePhone?.trim() || null,
      normalizedAlternatePhone: row.alternatePhone
        ? normalizePhone(row.alternatePhone)
        : null,
      email,
      company: row.company?.trim() || null,
      location: row.location?.trim() || null,
      source: CUSTOMER_SOURCE.CSV_IMPORT,
      ...(customerType ? { customerType } : {}),
      tags,
      status: CUSTOMER_STATUS.ACTIVE,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: CUSTOMER_STATUS.ACTIVE,
          changedBy: actor._id,
          reason: 'Imported via CSV',
        },
      ],
      timeline: [
        {
          type: 'CUSTOMER_IMPORTED',
          summary: `Imported from CSV row ${rowNumber}`,
          actorId: actor._id,
        },
      ],
      potentialDuplicateOf: potentialMatch ? potentialMatch._id : null,
      duplicateReviewStatus: potentialMatch
        ? DUPLICATE_REVIEW_STATUS.FLAGGED
        : DUPLICATE_REVIEW_STATUS.NONE,
      createdBy: actor._id,
      updatedBy: actor._id,
    });

    seenPhonesInBatch.add(normalized);
    importedCount += 1;
    if (potentialMatch) {
      flaggedDuplicatesCount += 1;
    }
  }

  return {
    totalRows: rows.length,
    importedCount,
    skippedDuplicatesCount,
    flaggedDuplicatesCount,
    failedCount: errors.length,
    errors,
  };
};

export const exportCustomersToCsv = async ({ actor, query }) => {
  if (
    actor.role !== ROLES.SUPER_ADMIN &&
    actor.role !== ROLES.BRANCH_MANAGER &&
    actor.role !== ROLES.TEAM_LEADER
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to export customer records'
    );
  }

  const filter = await buildCustomerListFilter(actor, query);
  const customers = await Customer.find(filter)
    .populate('assignedTo', 'fullName email')
    .sort({ createdAt: -1 })
    .limit(MAX_EXPORT_ROWS)
    .lean();

  const headers = [
    { key: 'customerCode', label: 'Customer Code' },
    { key: 'name', label: 'Name' },
    { key: 'primaryPhone', label: 'Primary Phone' },
    { key: 'alternatePhone', label: 'Alternate Phone' },
    { key: 'email', label: 'Email' },
    { key: 'company', label: 'Company' },
    { key: 'location', label: 'Location' },
    { key: 'source', label: 'Source' },
    { key: 'customerType', label: 'Customer Type' },
    { key: 'status', label: 'Status' },
    { key: 'tags', label: 'Tags' },
    { key: 'assignedEmployee', label: 'Assigned Employee' },
    { key: 'duplicateReviewStatus', label: 'Duplicate Review Status' },
    { key: 'createdAt', label: 'Created At' },
  ];

  const rows = customers.map((item) => ({
    customerCode: item.customerCode,
    name: item.name,
    primaryPhone: item.primaryPhone,
    alternatePhone: item.alternatePhone || '',
    email: item.email || '',
    company: item.company || '',
    location: item.location || '',
    source: item.source,
    customerType: item.customerType,
    status: item.status,
    tags: Array.isArray(item.tags) ? item.tags.join('|') : '',
    assignedEmployee: item.assignedTo?.fullName || '',
    duplicateReviewStatus: item.duplicateReviewStatus,
    createdAt: item.createdAt ? new Date(item.createdAt).toISOString() : '',
  }));

  return {
    csvContent: serializeToCsv(headers, rows),
    exportedCount: rows.length,
  };
};
