import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { TELEPHONY_PROVIDERS } from '../constants/call.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ROLES } from '../constants/roles.js';
import { getTelephonyProvider } from '../integrations/telephony/TelephonyFactory.js';
import { Branch } from '../models/Branch.model.js';
import { Extension, EXTENSION_STATUS } from '../models/Extension.model.js';
import { Organization } from '../models/Organization.model.js';
import { TelephonyConfig } from '../models/TelephonyConfig.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';
import { recordAuditLog } from './auditLog.service.js';

const ensureOrgActor = (actor) => {
  if (!actor || !actor.organizationId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'User must belong to an organization to access telephony resources'
    );
  }
  return actor.organizationId;
};

const ensureSuperAdmin = (actor) => {
  const orgId = ensureOrgActor(actor);
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only SUPER_ADMIN can configure central PBX settings and central virtual numbers'
    );
  }
  return orgId;
};

const ensureExtensionAdmin = (actor) => {
  const orgId = ensureOrgActor(actor);
  if (actor.role !== ROLES.SUPER_ADMIN && actor.role !== ROLES.BRANCH_ADMIN) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only SUPER_ADMIN or BRANCH_ADMIN can manage employee extensions'
    );
  }
  if (actor.role === ROLES.BRANCH_ADMIN && !actor.branchId) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admin must be assigned to an active branch'
    );
  }
  return orgId;
};

const getOrCreateConfig = async (organizationId) => {
  let config = await TelephonyConfig.findOne({ organizationId });
  if (!config) {
    config = await TelephonyConfig.create({
      organizationId,
      activeProvider: (env.telephonyProvider || 'mock').toUpperCase(),
      asterisk: {
        ariBaseUrl: env.asterisk.ariBaseUrl || '',
        ariUsername: env.asterisk.ariUsername || '',
        ariPassword: env.asterisk.ariPassword || '',
        wssUrl: env.asterisk.wsUrl || '',
        sipDomain: env.asterisk.sipDomain || '',
        connectionStatus: env.asterisk.ariBaseUrl ? 'CONFIGURED' : 'NOT_CONFIGURED',
      },
    });
  }
  return config;
};

export const getCentralTelephonyConfig = async ({ actor }) => {
  const organizationId = ensureSuperAdmin(actor);
  const config = await getOrCreateConfig(organizationId);
  return config;
};

export const updateCentralTelephonyConfig = async ({ actor, payload }) => {
  const organizationId = ensureSuperAdmin(actor);
  const config = await getOrCreateConfig(organizationId);

  if (payload.activeProvider !== undefined) {
    config.activeProvider = payload.activeProvider;
  }

  if (payload.asterisk) {
    const a = payload.asterisk;
    if (a.host !== undefined) config.asterisk.host = a.host;
    if (a.ariBaseUrl !== undefined) config.asterisk.ariBaseUrl = a.ariBaseUrl;
    if (a.ariUsername !== undefined) config.asterisk.ariUsername = a.ariUsername;
    if (a.ariPassword) config.asterisk.ariPassword = a.ariPassword;
    if (a.ariAppName !== undefined) config.asterisk.ariAppName = a.ariAppName;
    if (a.amiPort !== undefined) config.asterisk.amiPort = a.amiPort;
    if (a.amiUsername !== undefined) config.asterisk.amiUsername = a.amiUsername;
    if (a.amiPassword) config.asterisk.amiPassword = a.amiPassword;
    if (a.wssUrl !== undefined) config.asterisk.wssUrl = a.wssUrl;
    if (a.sipDomain !== undefined) config.asterisk.sipDomain = a.sipDomain;
    if (a.stunServers !== undefined) config.asterisk.stunServers = a.stunServers;
    if (a.contextInternal !== undefined) config.asterisk.contextInternal = a.contextInternal;
    if (a.contextInbound !== undefined) config.asterisk.contextInbound = a.contextInbound;
    if (a.contextOutbound !== undefined) config.asterisk.contextOutbound = a.contextOutbound;
    if (a.dtlsSrtpEnabled !== undefined) config.asterisk.dtlsSrtpEnabled = a.dtlsSrtpEnabled;
    if (a.webhookSecret) config.asterisk.webhookSecret = a.webhookSecret;

    config.asterisk.connectionStatus = config.asterisk.ariBaseUrl
      ? 'CONFIGURED'
      : 'NOT_CONFIGURED';
  }

  if (payload.sipTrunk) {
    const s = payload.sipTrunk;
    if (s.configured !== undefined) config.sipTrunk.configured = s.configured;
    if (s.providerName !== undefined) config.sipTrunk.providerName = s.providerName;
    if (s.sipHost !== undefined) config.sipTrunk.sipHost = s.sipHost;
    if (s.sipUsername !== undefined) config.sipTrunk.sipUsername = s.sipUsername;
    if (s.sipPassword) config.sipTrunk.sipPassword = s.sipPassword;
    if (s.status !== undefined) config.sipTrunk.status = s.status;
  }

  if (payload.recording) {
    const r = payload.recording;
    if (r.enabledForInternal !== undefined) config.recording.enabledForInternal = r.enabledForInternal;
    if (r.enabledForExternal !== undefined) config.recording.enabledForExternal = r.enabledForExternal;
    if (r.storageAdapter !== undefined) config.recording.storageAdapter = r.storageAdapter;
    if (r.retentionDays !== undefined) config.recording.retentionDays = r.retentionDays;
  }

  config.updatedBy = actor._id;
  await config.save();

  await recordAuditLog({
    organizationId,
    actorId: actor._id,
    actorRole: actor.role,
    action: 'TELEPHONY_CONFIG_UPDATED',
    entityType: 'TelephonyConfig',
    entityId: config._id,
    metadata: {
      activeProvider: config.activeProvider,
      ariBaseUrl: config.asterisk?.ariBaseUrl || null,
      wssUrl: config.asterisk?.wssUrl || null,
    },
  });

  return config;
};

export const updateCentralNumbers = async ({ actor, payload }) => {
  const organizationId = ensureSuperAdmin(actor);
  const config = await getOrCreateConfig(organizationId);

  const validateBranchRef = async (branchId) => {
    if (!branchId) return null;
    const branch = await Branch.findOne({ _id: branchId, organizationId });
    if (!branch) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Default routing branch must belong to your organization'
      );
    }
    return branch._id;
  };

  if (payload.centralInboundNumber) {
    const branchRef = await validateBranchRef(payload.centralInboundNumber.defaultBranchId);
    config.centralInboundNumber = {
      ...config.centralInboundNumber.toObject?.(),
      ...payload.centralInboundNumber,
      defaultBranchId: branchRef ?? config.centralInboundNumber?.defaultBranchId ?? null,
    };
  }

  if (payload.centralOutboundNumber) {
    const branchRef = await validateBranchRef(payload.centralOutboundNumber.defaultBranchId);
    config.centralOutboundNumber = {
      ...config.centralOutboundNumber.toObject?.(),
      ...payload.centralOutboundNumber,
      defaultBranchId: branchRef ?? config.centralOutboundNumber?.defaultBranchId ?? null,
    };
  }

  config.updatedBy = actor._id;
  await config.save();

  await recordAuditLog({
    organizationId,
    actorId: actor._id,
    actorRole: actor.role,
    action: 'CENTRAL_NUMBERS_UPDATED',
    entityType: 'TelephonyConfig',
    entityId: config._id,
    metadata: {
      centralInboundNumber: config.centralInboundNumber?.number || null,
      centralOutboundNumber: config.centralOutboundNumber?.number || null,
    },
  });

  return {
    centralInboundNumber: config.centralInboundNumber,
    centralOutboundNumber: config.centralOutboundNumber,
  };
};

export const testAsteriskConnectivity = async ({ actor, payload = {} }) => {
  const organizationId = ensureSuperAdmin(actor);
  const config = await TelephonyConfig.findOne({ organizationId }).select(
    '+asterisk.ariPassword'
  );

  const asteriskProvider = getTelephonyProvider(TELEPHONY_PROVIDERS.ASTERISK);
  const testResult = await asteriskProvider.testAriConnection({
    ariBaseUrl: payload.ariBaseUrl || config?.asterisk?.ariBaseUrl,
    ariUsername: payload.ariUsername || config?.asterisk?.ariUsername,
    ariPassword: payload.ariPassword || config?.asterisk?.ariPassword,
  });

  if (config) {
    config.asterisk.connectionStatus = testResult.status;
    config.asterisk.lastTestedAt = new Date();
    config.asterisk.lastTestMessage = testResult.message;
    await config.save();
  }

  return testResult;
};

export const getPublicCentralSummary = async ({ actor }) => {
  const organizationId = ensureOrgActor(actor);
  const config = await getOrCreateConfig(organizationId);
  return {
    activeProvider: config.activeProvider,
    connectionStatus: config.asterisk?.connectionStatus || 'NOT_CONFIGURED',
    centralInboundNumber: config.centralInboundNumber?.number || null,
    centralOutboundNumber: config.centralOutboundNumber?.number || null,
    webrtcConfigured: Boolean(config.asterisk?.wssUrl || env.asterisk.wsUrl),
  };
};

const generateNextExtensionNumber = async (organizationId, start = 1001) => {
  const existing = await Extension.find({ organizationId })
    .select('extensionNumber')
    .lean();
  const used = new Set(existing.map((e) => e.extensionNumber));
  let candidate = start;
  while (used.has(String(candidate)) && candidate < 999999) {
    candidate += 1;
  }
  return String(candidate);
};

export const listExtensions = async ({ actor, query = {} }) => {
  const organizationId = ensureOrgActor(actor);
  const { page, limit, skip } = parsePagination(query);

  const filter = { organizationId };
  if (actor.role !== ROLES.SUPER_ADMIN) {
    if (!actor.branchId) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'User must belong to an authorized branch'
      );
    }
    if (query.branchId && String(query.branchId) !== String(actor.branchId)) {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Access denied: cannot list extensions from another branch'
      );
    }
    filter.branchId = actor.branchId;
  } else if (query.branchId) {
    filter.branchId = query.branchId;
  }

  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ extensionNumber: regex }, { sipUsername: regex }, { displayName: regex }];
  }

  const [extensions, total] = await Promise.all([
    Extension.find(filter)
      .populate('userId', 'employeeId fullName email role status availabilityStatus')
      .populate('branchId', 'code name')
      .sort({ extensionNumber: 1 })
      .skip(skip)
      .limit(limit),
    Extension.countDocuments(filter),
  ]);

  return {
    extensions,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

export const assignEmployeeExtension = async ({ actor, payload }) => {
  const organizationId = ensureExtensionAdmin(actor);
  const { employeeId, extensionNumber, webrtcEnabled = true, replaceExisting = false } = payload;

  const employee = await User.findById(employeeId);
  if (!employee || String(employee.organizationId) !== String(organizationId)) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      'Employee not found in this organization'
    );
  }
  if (employee.status !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cannot assign a telephony extension to an inactive or suspended employee'
    );
  }
  if (!employee.branchId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Employee must belong to an active branch before receiving an extension'
    );
  }
  if (
    actor.role === ROLES.BRANCH_ADMIN &&
    String(employee.branchId) !== String(actor.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admins can only assign extensions to employees within their own branch'
    );
  }

  const currentActive = await Extension.findOne({
    organizationId,
    userId: employee._id,
    status: EXTENSION_STATUS.ACTIVE,
  });

  if (currentActive) {
    if (!replaceExisting) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Employee already holds active extension ${currentActive.extensionNumber}. Pass replaceExisting=true or deactivate it first.`
      );
    }
    currentActive.status = EXTENSION_STATUS.INACTIVE;
    currentActive.updatedBy = actor._id;
    currentActive.assignmentHistory.push({
      userId: employee._id,
      assignedBy: actor._id,
      action: 'DEACTIVATED',
      reason: 'Replaced with newly assigned extension',
    });
    await currentActive.save();
  }

  const extNumber = extensionNumber
    ? String(extensionNumber).trim()
    : await generateNextExtensionNumber(organizationId, 1001);

  const duplicateExt = await Extension.findOne({
    organizationId,
    extensionNumber: extNumber,
  });
  if (duplicateExt) {
    if (duplicateExt.status === EXTENSION_STATUS.ACTIVE) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        `Extension ${extNumber} is already assigned and active in this organization`
      );
    }
    // Reactivate recycled inactive extension under this employee
    duplicateExt.branchId = employee.branchId;
    duplicateExt.userId = employee._id;
    duplicateExt.displayName = employee.fullName;
    duplicateExt.webrtcEnabled = webrtcEnabled;
    duplicateExt.status = EXTENSION_STATUS.ACTIVE;
    duplicateExt.updatedBy = actor._id;
    duplicateExt.assignmentHistory.push({
      userId: employee._id,
      assignedBy: actor._id,
      action: 'REACTIVATED',
      reason: 'Reassigned to employee',
    });
    await duplicateExt.save();

    employee.extensionNumber = duplicateExt.extensionNumber;
    employee.extensionId = duplicateExt._id;
    await employee.save();

    await recordAuditLog({
      organizationId,
      branchId: employee.branchId,
      actorId: actor._id,
      actorRole: actor.role,
      action: 'EXTENSION_ASSIGNED',
      entityType: 'Extension',
      entityId: duplicateExt._id,
      metadata: {
        employeeId: employee._id.toString(),
        extensionNumber: duplicateExt.extensionNumber,
        reactivated: true,
      },
    });

    return duplicateExt;
  }

  const org = await Organization.findById(organizationId).select('code');
  const prefix = (org?.code || 'org').toLowerCase().replace(/[^a-z0-9]/g, '');
  const sipUsername = `${prefix}_${extNumber}`;
  const sipSecret = crypto.randomBytes(12).toString('hex');

  const extension = await Extension.create({
    organizationId,
    branchId: employee.branchId,
    userId: employee._id,
    extensionNumber: extNumber,
    sipUsername,
    sipSecret,
    displayName: employee.fullName,
    webrtcEnabled,
    status: EXTENSION_STATUS.ACTIVE,
    assignmentHistory: [
      {
        userId: employee._id,
        assignedBy: actor._id,
        action: extensionNumber ? 'ASSIGNED' : 'GENERATED',
        reason: 'Assigned to active employee',
      },
    ],
    createdBy: actor._id,
    updatedBy: actor._id,
  });

  employee.extensionNumber = extension.extensionNumber;
  employee.extensionId = extension._id;
  await employee.save();

  await recordAuditLog({
    organizationId,
    branchId: employee.branchId,
    actorId: actor._id,
    actorRole: actor.role,
    action: 'EXTENSION_ASSIGNED',
    entityType: 'Extension',
    entityId: extension._id,
    metadata: {
      employeeId: employee._id.toString(),
      extensionNumber: extension.extensionNumber,
    },
  });

  return extension;
};

export const deactivateExtension = async ({ actor, extensionId, reason = null }) => {
  const organizationId = ensureExtensionAdmin(actor);
  const extension = await Extension.findById(extensionId);
  if (!extension || String(extension.organizationId) !== String(organizationId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Extension not found');
  }

  if (
    actor.role === ROLES.BRANCH_ADMIN &&
    String(extension.branchId) !== String(actor.branchId)
  ) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Branch Admins can only deactivate extensions within their own branch'
    );
  }

  if (extension.status === EXTENSION_STATUS.INACTIVE) {
    return extension;
  }

  const prevUserId = extension.userId;
  extension.status = EXTENSION_STATUS.INACTIVE;
  extension.userId = null;
  extension.updatedBy = actor._id;
  extension.assignmentHistory.push({
    userId: prevUserId,
    assignedBy: actor._id,
    action: 'DEACTIVATED',
    reason: reason || 'Deactivated by administrator',
  });
  await extension.save();

  if (prevUserId) {
    await User.updateOne(
      { _id: prevUserId, extensionId: extension._id },
      { $set: { extensionNumber: null, extensionId: null } }
    );
  }

  await recordAuditLog({
    organizationId,
    branchId: extension.branchId,
    actorId: actor._id,
    actorRole: actor.role,
    action: 'EXTENSION_DEACTIVATED',
    entityType: 'Extension',
    entityId: extension._id,
    metadata: {
      extensionNumber: extension.extensionNumber,
      previousUserId: prevUserId ? prevUserId.toString() : null,
      reason,
    },
  });

  return extension;
};

export const getMyExtensionCredentials = async ({ actor }) => {
  const organizationId = ensureOrgActor(actor);
  const [extension, config] = await Promise.all([
    Extension.findOne({
      organizationId,
      userId: actor._id,
      status: EXTENSION_STATUS.ACTIVE,
    }).select('+sipSecret'),
    getOrCreateConfig(organizationId),
  ]);

  if (!extension) {
    return {
      assigned: false,
      extension: null,
      webrtc: {
        activeProvider: config.activeProvider,
        wssUrl: config.asterisk?.wssUrl || env.asterisk.wsUrl || null,
        sipDomain: config.asterisk?.sipDomain || env.asterisk.sipDomain || null,
        stunServers: config.asterisk?.stunServers || ['stun:stun.l.google.com:19302'],
        dtlsSrtpEnabled: config.asterisk?.dtlsSrtpEnabled ?? true,
        centralOutboundNumber: config.centralOutboundNumber?.number || null,
      },
    };
  }

  return {
    assigned: true,
    extension: {
      id: extension._id.toString(),
      extensionNumber: extension.extensionNumber,
      sipUsername: extension.sipUsername,
      sipSecret: extension.sipSecret,
      displayName: extension.displayName || actor.fullName,
      webrtcEnabled: extension.webrtcEnabled,
      status: extension.status,
    },
    webrtc: {
      activeProvider: config.activeProvider,
      wssUrl: config.asterisk?.wssUrl || env.asterisk.wsUrl || null,
      sipDomain: config.asterisk?.sipDomain || env.asterisk.sipDomain || null,
      stunServers: config.asterisk?.stunServers || ['stun:stun.l.google.com:19302'],
      dtlsSrtpEnabled: config.asterisk?.dtlsSrtpEnabled ?? true,
      centralOutboundNumber: config.centralOutboundNumber?.number || null,
    },
  };
};

export const generateAsteriskPjsipConfig = async ({ actor }) => {
  const organizationId = ensureSuperAdmin(actor);
  const [config, extensions] = await Promise.all([
    getOrCreateConfig(organizationId),
    Extension.find({ organizationId, status: EXTENSION_STATUS.ACTIVE })
      .sort({ extensionNumber: 1 })
      .lean(),
  ]);

  const contextInternal = config.asterisk?.contextInternal || 'from-internal';
  const blocks = extensions.map(
    (ext) => `; Extension ${ext.extensionNumber} (${ext.displayName || ext.sipUsername})
[${ext.sipUsername}]
type=endpoint
aors=${ext.sipUsername}
auth=${ext.sipUsername}-auth
webrtc=yes
dtls_auto_generate_cert=yes
use_avpf=yes
media_encryption=dtls
dtls_verify=fingerprint
dtls_setup=actpass
ice_support=yes
media_use_received_transport=yes
rtcp_mux=yes
context=${contextInternal}
disallow=all
allow=opus,ulaw,alaw

[${ext.sipUsername}]
type=aor
max_contacts=2
remove_existing=yes

[${ext.sipUsername}-auth]
type=auth
auth_type=userpass
username=${ext.sipUsername}
password=<STORED_IN_DB_SIP_SECRET>
`
  );

  return {
    totalActiveExtensions: extensions.length,
    contextInternal,
    pjsipEndpointsConf: blocks.join('\n'),
  };
};
