import crypto from 'node:crypto';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { BRANCH_STATUS } from '../constants/branch.js';
import {
  CUSTOMER_SOURCE,
  CUSTOMER_STATUS,
} from '../constants/customer.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import {
  ACTIVE_LEAD_STATUSES,
  ASSIGNMENT_MODE,
  LEAD_PRIORITY,
  LEAD_PRIORITY_LIST,
  LEAD_SOURCE,
  LEAD_SOURCE_LIST,
  LEAD_STATUS,
  LEAD_STATUS_TRANSITIONS,
  TERMINAL_LEAD_STATUSES,
} from '../constants/lead.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ROLES } from '../constants/roles.js';
import { Branch } from '../models/Branch.model.js';
import { Customer } from '../models/Customer.model.js';
import { Lead } from '../models/Lead.model.js';
import { LeadAssignment } from '../models/LeadAssignment.model.js';
import { Organization } from '../models/Organization.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { parseCsvText } from '../utils/csv.js';
import { withTransactionIfSupported } from '../utils/dbTransaction.js';
import {
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/pagination.js';
import { normalizePhone } from '../utils/phone.js';
import { parseSpreadsheetBuffer, pickRowField } from '../utils/spreadsheet.js';

const USER_PUBLIC_FIELDS = 'employeeId fullName email role status';
const CUSTOMER_PUBLIC_FIELDS = 'customerCode name primaryPhone email company status';

const generateLeadCode = () =>
  `LD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const generateCustomerCode = () =>
  `CUS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const isLeadActiveStatus = (status) => ACTIVE_LEAD_STATUSES.includes(status);

const ensureActorOrg = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access leads'
    );
  }
  return actor.organizationId;
};

const ensureLeadPermission = (actor) => {
  if (!actor || !actor.role) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Authentication role is required to access Lead Management'
    );
  }
};

const isSelfScopedAgent = (role) =>
  role === ROLES.TELECALLER || role === ROLES.EMPLOYEE;

const hasLeadAdminPrivilege = (role) =>
  role === ROLES.SUPER_ADMIN ||
  role === ROLES.BRANCH_ADMIN ||
  role === ROLES.BRANCH_MANAGER ||
  role === ROLES.TEAM_LEADER;

const extractId = (val) =>
  val && val._id ? String(val._id) : val ? String(val) : null;

export const ensureLeadAccess = async (actor, lead) => {
  ensureLeadPermission(actor);
  const orgId = ensureActorOrg(actor);

  if (extractId(lead.organizationId) !== extractId(orgId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-organization lead access is forbidden'
    );
  }

  if (actor.role === ROLES.SUPER_ADMIN) {
    return;
  }

  if (!actor.branchId || extractId(actor.branchId) !== extractId(lead.branchId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: cross-branch lead access is forbidden'
    );
  }

  if (
    isSelfScopedAgent(actor.role) &&
    (!lead.assignedTo || extractId(lead.assignedTo) !== extractId(actor._id))
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Access denied: agents can only access assigned leads'
    );
  }

  if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
    const actorTeamId = extractId(actor.teamId);
    if (lead.assignedTeamId) {
      if (extractId(lead.assignedTeamId) !== actorTeamId) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: team leaders can only access leads assigned to their team'
        );
      }
      return;
    }

    if (lead.assignedTo) {
      const assignee = await User.findById(extractId(lead.assignedTo)).select('teamId');
      if (!assignee || extractId(assignee.teamId) !== actorTeamId) {
        throw new ApiError(
          HTTP_STATUS.FORBIDDEN,
          'Access denied: team leaders can only access leads assigned to their team'
        );
      }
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
      'Cannot create leads in an inactive or suspended organization'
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
        'Access denied: cannot create leads in another branch'
      );
    }
    resolvedBranchId = actor.branchId;
  } else if (!resolvedBranchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'branchId is required when creating a lead'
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
      'Cannot create lead under an inactive branch'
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
      'Cannot assign lead to an employee from another organization'
    );
  }
  if (!assignee.branchId || String(assignee.branchId) !== String(branchId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Assigned employee must belong to the same branch as the lead'
    );
  }
  if (assignee.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign lead to an inactive or suspended employee'
    );
  }
  return assignee;
};

export const createLead = async ({ actor, payload }) => {
  ensureLeadPermission(actor);
  const organizationId = ensureActorOrg(actor);
  const branch = await resolveBranchForWrite(actor, payload.branchId);

  const customer = await Customer.findById(payload.customerId);
  if (!customer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Customer not found');
  }
  if (String(customer.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Cannot create lead for a customer in another organization'
    );
  }
  if (String(customer.branchId) !== String(branch._id)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Customer does not belong to the specified branch'
    );
  }

  let assignedTo = payload.assignedTo ?? null;
  let assignedTeamId = payload.assignedTeamId ?? null;

  if (isSelfScopedAgent(actor.role)) {
    if (assignedTo && String(assignedTo) !== String(actor._id)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Agents cannot assign leads to other employees'
      );
    }
    assignedTo = actor._id;
    assignedTeamId = actor.teamId || null;
  } else if (assignedTo) {
    const assignee = await validateAssigneeInBranch(
      assignedTo,
      organizationId,
      branch._id
    );
    if (!assignedTeamId && assignee.teamId) {
      assignedTeamId = assignee.teamId;
    }
  }

  if (assignedTeamId) {
    const team = await Team.findById(assignedTeamId);
    if (!team) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Assigned team not found');
    }
    if (String(team.organizationId) !== String(organizationId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Cannot assign lead to a team from another organization'
      );
    }
    if (String(team.branchId) !== String(branch._id)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Assigned team must belong to the same branch as the lead'
      );
    }
    if (team.status !== 'ACTIVE') {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cannot assign lead to an inactive team'
      );
    }
  }

  const initialStatus = assignedTo ? LEAD_STATUS.ASSIGNED : LEAD_STATUS.NEW;
  const timeline = [
    {
      type: 'LEAD_CREATED',
      summary: `Lead '${payload.title}' created`,
      actorId: actor._id,
      metadata: { status: initialStatus },
    },
  ];
  const notes = [];
  if (payload.initialNote) {
    notes.push({ content: payload.initialNote, createdBy: actor._id });
    timeline.push({
      type: 'NOTE_ADDED',
      summary: 'Initial lead note added',
      actorId: actor._id,
    });
  }

  const lead = await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    const [createdLead] = await Lead.create(
      [
        {
          leadCode: generateLeadCode(),
          organizationId,
          branchId: branch._id,
          customerId: customer._id,
          title: payload.title,
          source: payload.source || LEAD_SOURCE.MANUAL,
          category: payload.category || 'GENERAL',
          priority: payload.priority || LEAD_PRIORITY.MEDIUM,
          status: initialStatus,
          assignedTo,
          assignedTeamId,
          expectedValue: payload.expectedValue ?? 0,
          requiredSkills: payload.requiredSkills || [],
          preferredLanguage: payload.preferredLanguage || null,
          nextFollowUpAt: payload.nextFollowUpAt || null,
          notes,
          statusHistory: [
            {
              fromStatus: null,
              toStatus: initialStatus,
              changedBy: actor._id,
              reason: 'Lead created',
            },
          ],
          timeline,
          createdBy: actor._id,
          updatedBy: actor._id,
        },
      ],
      sessionOpts
    );

    if (assignedTo) {
      await User.findByIdAndUpdate(
        assignedTo,
        { $inc: { activeLeadCount: 1 } },
        sessionOpts
      );
      await LeadAssignment.create(
        [
          {
            organizationId,
            branchId: branch._id,
            leadId: createdLead._id,
            previousAssigneeId: null,
            assignedTo,
            assignedBy: actor._id,
            teamId: assignedTeamId,
            mode: ASSIGNMENT_MODE.MANUAL,
            reason: 'Initial assignment at lead creation',
          },
        ],
        sessionOpts
      );
    }

    return createdLead;
  });

  return Lead.findById(lead._id)
    .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS);
};

export const listLeads = async ({ actor, query }) => {
  ensureLeadPermission(actor);
  const organizationId = ensureActorOrg(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId, isArchived: { $ne: true } };

  if (actor.role === ROLES.SUPER_ADMIN) {
    if (query.branchId) filter.branchId = query.branchId;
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
        'Access denied: cross-branch lead access is forbidden'
      );
    }
    filter.branchId = actor.branchId;
  }

  if (isSelfScopedAgent(actor.role)) {
    filter.assignedTo = actor._id;
  } else if (actor.role === ROLES.TEAM_LEADER && actor.teamId) {
    if (
      query.assignedTeamId &&
      String(query.assignedTeamId) !== String(actor.teamId)
    ) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: team leaders cannot query leads assigned to another team'
      );
    }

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
          'Access denied: team leaders can only filter leads assigned to their team members'
        );
      }
      filter.assignedTo = query.assignedTo;
    } else {
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { assignedTeamId: actor.teamId },
            { assignedTeamId: null, assignedTo: null },
            { assignedTo: { $in: teamMemberIds } },
          ],
        },
      ];
    }
  } else if (query.assignedTo) {
    filter.assignedTo = query.assignedTo;
  }

  if (query.assignedTeamId) filter.assignedTeamId = query.assignedTeamId;
  if (query.customerId) filter.customerId = query.customerId;
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.source) filter.source = query.source;

  if (query.overdueOnly) {
    filter.status = { $in: ACTIVE_LEAD_STATUSES };
    filter.nextFollowUpAt = { $ne: null, $lt: new Date() };
  }

  if (query.neglectedDays) {
    const cutoff = new Date(
      Date.now() - query.neglectedDays * 24 * 60 * 60 * 1000
    );
    filter.status = { $in: ACTIVE_LEAD_STATUSES };
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [
          { lastContactedAt: null, createdAt: { $lt: cutoff } },
          { lastContactedAt: { $lt: cutoff } },
        ],
      },
    ];
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [{ leadCode: regex }, { title: regex }, { category: regex }],
      },
    ];
  }

  const sortField = query.sortBy || 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
      .populate('assignedTo', USER_PUBLIC_FIELDS)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Lead.countDocuments(filter),
  ]);

  return {
    leads,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const getLeadById = async ({ actor, leadId }) => {
  const lead = await Lead.findById(leadId)
    .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }

  await ensureLeadAccess(actor, lead);
  return lead;
};

export const updateLead = async ({ actor, leadId, payload }) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }

  await ensureLeadAccess(actor, lead);

  if (payload.title !== undefined) lead.title = payload.title;
  if (payload.source !== undefined) lead.source = payload.source;
  if (payload.category !== undefined) lead.category = payload.category;
  if (payload.priority !== undefined) lead.priority = payload.priority;
  if (payload.expectedValue !== undefined) {
    lead.expectedValue = payload.expectedValue;
  }
  if (payload.requiredSkills !== undefined) {
    lead.requiredSkills = payload.requiredSkills;
  }
  if (payload.preferredLanguage !== undefined) {
    lead.preferredLanguage = payload.preferredLanguage;
  }
  if (payload.nextFollowUpAt !== undefined) {
    lead.nextFollowUpAt = payload.nextFollowUpAt;
  }

  lead.timeline.push({
    type: 'LEAD_UPDATED',
    summary: 'Lead details updated',
    actorId: actor._id,
  });
  lead.updatedBy = actor._id;
  await lead.save();

  return Lead.findById(lead._id)
    .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS);
};

export const changeLeadStatus = async ({
  actor,
  leadId,
  status,
  reason = null,
  nextFollowUpAt = undefined,
}) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }

  await ensureLeadAccess(actor, lead);

  const previousStatus = lead.status;
  if (previousStatus === status) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Lead is already in '${status}' status`
    );
  }

  const allowedTransitions = LEAD_STATUS_TRANSITIONS[previousStatus] || [];
  if (!allowedTransitions.includes(status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Invalid lead status transition from '${previousStatus}' to '${status}'`
    );
  }

  const wasActive = isLeadActiveStatus(previousStatus);
  const willBeActive = isLeadActiveStatus(status);

  await withTransactionIfSupported(async (session) => {
    const sessionOpts = session ? { session } : {};
    lead.status = status;
    if (nextFollowUpAt !== undefined) {
      lead.nextFollowUpAt = nextFollowUpAt;
    }
    if (status === LEAD_STATUS.CONTACTED) {
      lead.lastContactedAt = new Date();
    }
    if (status === LEAD_STATUS.CONVERTED) {
      lead.convertedAt = new Date();
    }
    if (TERMINAL_LEAD_STATUSES.includes(status)) {
      lead.closedAt = new Date();
      if (status === LEAD_STATUS.LOST && reason) {
        lead.lostReason = reason;
      }
    } else {
      lead.closedAt = null;
    }

    lead.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: status,
      changedBy: actor._id,
      reason,
    });
    lead.timeline.push({
      type: 'STATUS_CHANGED',
      summary: `Lead status changed from ${previousStatus} to ${status}`,
      actorId: actor._id,
      metadata: { fromStatus: previousStatus, toStatus: status, reason },
    });
    lead.updatedBy = actor._id;
    await lead.save(sessionOpts);

    if (lead.assignedTo && wasActive !== willBeActive) {
      const delta = willBeActive ? 1 : -1;
      await User.findByIdAndUpdate(
        lead.assignedTo,
        { $inc: { activeLeadCount: delta } },
        sessionOpts
      );
    }

    if (status === LEAD_STATUS.CONVERTED) {
      await Customer.findByIdAndUpdate(
        lead.customerId,
        {
          $set: { status: CUSTOMER_STATUS.CONVERTED, updatedBy: actor._id },
          $push: {
            statusHistory: {
              toStatus: CUSTOMER_STATUS.CONVERTED,
              changedBy: actor._id,
              reason: `Lead ${lead.leadCode} converted`,
            },
            timeline: {
              type: 'LEAD_CONVERTED',
              summary: `Lead ${lead.leadCode} marked as converted`,
              actorId: actor._id,
              metadata: { leadId: lead._id.toString() },
            },
          },
        },
        sessionOpts
      );
    }
  });

  return Lead.findById(lead._id)
    .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS);
};

export const addLeadNote = async ({ actor, leadId, content }) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }

  await ensureLeadAccess(actor, lead);

  lead.notes.push({ content, createdBy: actor._id });
  lead.timeline.push({
    type: 'NOTE_ADDED',
    summary: content.slice(0, 140),
    actorId: actor._id,
  });
  lead.updatedBy = actor._id;
  await lead.save();

  return lead;
};

export const getLeadTimeline = async ({ actor, leadId }) => {
  const lead = await Lead.findById(leadId)
    .populate('customerId', CUSTOMER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }

  await ensureLeadAccess(actor, lead);

  const assignmentHistory = await LeadAssignment.find({
    organizationId: lead.organizationId,
    leadId: lead._id,
  })
    .populate('previousAssigneeId', USER_PUBLIC_FIELDS)
    .populate('assignedTo', USER_PUBLIC_FIELDS)
    .populate('assignedBy', USER_PUBLIC_FIELDS)
    .sort({ assignedAt: -1 });

  return {
    lead: {
      id: lead._id.toString(),
      leadCode: lead.leadCode,
      title: lead.title,
      status: lead.status,
      priority: lead.priority,
      customer: lead.customerId,
      assignedTo: lead.assignedTo,
    },
    notes: [...lead.notes].reverse(),
    statusHistory: [...lead.statusHistory].reverse(),
    assignmentHistory,
    timeline: [...lead.timeline].reverse(),
  };
};

export const previewLeadImport = async ({
  actor,
  fileBuffer,
  originalName = 'leads.csv',
}) => {
  if (!hasLeadAdminPrivilege(actor.role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to preview lead imports'
    );
  }

  const rows = parseSpreadsheetBuffer({ buffer: fileBuffer, originalName });
  if (rows.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Spreadsheet must include a header row and at least one lead row'
    );
  }
  if (rows.length > 1000) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Lead import is limited to 1000 rows per upload'
    );
  }

  const organizationId = ensureActorOrg(actor);
  const sampleRows = rows.slice(0, 15).map((row) => {
    const title = pickRowField(row, 'title', 'leadTitle', 'Lead Title');
    const customerName = pickRowField(row, 'customerName', 'name', 'Customer Name');
    const phone = pickRowField(row, 'phone', 'primaryPhone', 'Primary Phone');
    const normalized = normalizePhone(phone);
    const issues = [];
    if (title.length < 2) issues.push('Missing/short lead title');
    if (!normalized || normalized.replace(/\D/g, '').length < 7) {
      issues.push('Invalid phone number');
    }
    return {
      rowNumber: row.__rowNumber,
      title,
      customerName,
      phone,
      email: pickRowField(row, 'email', 'Email'),
      priority: pickRowField(row, 'priority', 'Priority') || 'MEDIUM',
      source: pickRowField(row, 'source', 'Source') || 'CSV_IMPORT',
      valid: issues.length === 0,
      issues,
    };
  });

  const validRowsCount = rows.filter((row) => {
    const title = pickRowField(row, 'title', 'leadTitle', 'Lead Title');
    const phone = pickRowField(row, 'phone', 'primaryPhone', 'Primary Phone');
    const normalized = normalizePhone(phone);
    return title.length >= 2 && normalized && normalized.replace(/\D/g, '').length >= 7;
  }).length;

  return {
    organizationId: organizationId.toString(),
    originalName,
    totalRows: rows.length,
    validRowsCount,
    invalidRowsCount: rows.length - validRowsCount,
    preview: sampleRows,
  };
};

export const archiveLead = async ({ actor, leadId }) => {
  if (!hasLeadAdminPrivilege(actor.role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to archive leads'
    );
  }

  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Lead not found');
  }
  await ensureLeadAccess(actor, lead);

  if (!lead.isArchived) {
    const wasActive = isLeadActiveStatus(lead.status);
    lead.isArchived = true;
    lead.archivedAt = new Date();
    lead.archivedBy = actor._id;
    lead.updatedBy = actor._id;
    lead.timeline.push({
      type: 'LEAD_ARCHIVED',
      summary: 'Lead soft-archived',
      actorId: actor._id,
    });
    await lead.save();

    if (lead.assignedTo && wasActive) {
      await User.findByIdAndUpdate(lead.assignedTo, {
        $inc: { activeLeadCount: -1 },
      });
    }
  }

  return lead;
};

export const importLeadsFromCsv = async ({
  actor,
  branchId,
  csvBuffer,
  originalName = 'leads.csv',
}) => {
  if (!hasLeadAdminPrivilege(actor.role)) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Insufficient permissions to import leads'
    );
  }

  if (!csvBuffer || csvBuffer.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Spreadsheet file is empty');
  }

  const organizationId = ensureActorOrg(actor);
  const branch = await resolveBranchForWrite(actor, branchId);
  const rows = originalName.toLowerCase().endsWith('.csv')
    ? parseCsvText(csvBuffer.toString('utf8'))
    : parseSpreadsheetBuffer({ buffer: csvBuffer, originalName });

  if (rows.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Spreadsheet must include a header row and at least one lead row'
    );
  }
  if (rows.length > 1000) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Lead import is limited to 1000 rows per upload'
    );
  }

  let importedCount = 0;
  let createdCustomersCount = 0;
  let linkedCustomersCount = 0;
  const errors = [];

  for (const row of rows) {
    const rowNumber = row.__rowNumber;
    const title = pickRowField(row, 'title', 'leadTitle', 'Lead Title');
    const customerName = pickRowField(row, 'customerName', 'name', 'Customer Name');
    const rawPhone = pickRowField(row, 'phone', 'primaryPhone', 'Primary Phone');

    if (title.length < 2) {
      errors.push({ row: rowNumber, message: 'Lead title is required (min 2 chars)' });
      continue;
    }

    const normalized = normalizePhone(rawPhone);
    if (!normalized || normalized.replace(/\D/g, '').length < 7) {
      errors.push({ row: rowNumber, message: 'Valid customer phone is required' });
      continue;
    }

    let customer = await Customer.findOne({
      organizationId,
      normalizedPhone: normalized,
    });

    if (customer) {
      if (String(customer.branchId) !== String(branch._id)) {
        errors.push({
          row: rowNumber,
          message: `Existing customer ${customer.customerCode} belongs to a different branch`,
        });
        continue;
      }
      linkedCustomersCount += 1;
    } else {
      if (customerName.length < 2) {
        errors.push({
          row: rowNumber,
          message: 'customerName is required when creating a new customer',
        });
        continue;
      }
      customer = await Customer.create({
        customerCode: generateCustomerCode(),
        organizationId,
        branchId: branch._id,
        name: customerName,
        primaryPhone: rawPhone,
        normalizedPhone: normalized,
        email: row.email?.trim().toLowerCase() || null,
        company: row.company?.trim() || null,
        source: CUSTOMER_SOURCE.CSV_IMPORT,
        status: CUSTOMER_STATUS.ACTIVE,
        statusHistory: [
          {
            fromStatus: null,
            toStatus: CUSTOMER_STATUS.ACTIVE,
            changedBy: actor._id,
            reason: 'Created during Lead CSV import',
          },
        ],
        timeline: [
          {
            type: 'CUSTOMER_IMPORTED',
            summary: `Created via Lead CSV import row ${rowNumber}`,
            actorId: actor._id,
          },
        ],
        createdBy: actor._id,
        updatedBy: actor._id,
      });
      createdCustomersCount += 1;
    }

    const rawPriority = (row.priority || '').trim().toUpperCase();
    const priority = LEAD_PRIORITY_LIST.includes(rawPriority)
      ? rawPriority
      : LEAD_PRIORITY.MEDIUM;

    const rawSource = (row.source || '').trim().toUpperCase();
    const source = LEAD_SOURCE_LIST.includes(rawSource)
      ? rawSource
      : LEAD_SOURCE.CSV_IMPORT;

    await Lead.create({
      leadCode: generateLeadCode(),
      organizationId,
      branchId: branch._id,
      customerId: customer._id,
      title,
      source,
      category: (row.category || 'GENERAL').trim().toUpperCase(),
      priority,
      status: LEAD_STATUS.NEW,
      expectedValue: Number(row.expectedValue) > 0 ? Number(row.expectedValue) : 0,
      requiredSkills: row.requiredSkills
        ? row.requiredSkills.split('|').map((s) => s.trim().toUpperCase()).filter(Boolean)
        : [],
      preferredLanguage: row.preferredLanguage?.trim().toUpperCase() || null,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: LEAD_STATUS.NEW,
          changedBy: actor._id,
          reason: 'Imported via CSV',
        },
      ],
      timeline: [
        {
          type: 'LEAD_IMPORTED',
          summary: `Imported from CSV row ${rowNumber}`,
          actorId: actor._id,
        },
      ],
      createdBy: actor._id,
      updatedBy: actor._id,
    });

    importedCount += 1;
  }

  return {
    totalRows: rows.length,
    importedCount,
    createdCustomersCount,
    linkedCustomersCount,
    failedCount: errors.length,
    errors,
  };
};
