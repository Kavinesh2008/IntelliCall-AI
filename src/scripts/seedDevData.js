import crypto from 'node:crypto';
import { connectDB, disconnectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import {
  CALL_CATEGORY,
  CALL_DIRECTION,
  CALL_OUTCOME,
  CALL_STATUS,
  RECORDING_STATUS,
  TELEPHONY_PROVIDERS,
} from '../constants/call.js';
import { ANALYSIS_STATUS, SENTIMENT_VALUES } from '../constants/conversation.js';
import {
  CUSTOMER_SOURCE,
  CUSTOMER_STATUS,
  CUSTOMER_TYPE,
  DUPLICATE_REVIEW_STATUS,
} from '../constants/customer.js';
import { FOLLOWUP_PRIORITY, FOLLOWUP_STATUS } from '../constants/followUp.js';
import {
  ASSIGNMENT_MODE,
  LEAD_PRIORITY,
  LEAD_SOURCE,
  LEAD_STATUS,
} from '../constants/lead.js';
import { NOTIFICATION_TYPES } from '../constants/notification.js';
import { ROLES } from '../constants/roles.js';
import { TASK_PRIORITY, TASK_STATUS } from '../constants/task.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { Branch } from '../models/Branch.model.js';
import { Call } from '../models/Call.model.js';
import { CallAnalysis } from '../models/CallAnalysis.model.js';
import { CallRecording } from '../models/CallRecording.model.js';
import { Customer } from '../models/Customer.model.js';
import { CustomerMemory } from '../models/CustomerMemory.model.js';
import { Extension, EXTENSION_STATUS } from '../models/Extension.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Lead } from '../models/Lead.model.js';
import { LeadAssignment } from '../models/LeadAssignment.model.js';
import { Notification } from '../models/Notification.model.js';
import { Organization } from '../models/Organization.model.js';
import { Task } from '../models/Task.model.js';
import { Team } from '../models/Team.model.js';
import { TelephonyConfig } from '../models/TelephonyConfig.model.js';
import { User } from '../models/User.model.js';
import { normalizePhone } from '../utils/phone.js';

/**
 * Comprehensive idempotent development seed script covering all 6 roles,
 * multi-branch/team hierarchy, central 2-number Asterisk config, extensions,
 * CRM duplicate/DND edge cases, all lead statuses, calls, recordings, AI analyses,
 * customer memory, follow-ups, tasks, notifications, and audit logs.
 * Strictly blocked in production environments.
 */
const runDevSeed = async () => {
  if (env.isProduction || process.env.NODE_ENV === 'production') {
    throw new Error(
      'Refusing to run development seed script in production environment.'
    );
  }

  validateEnv();
  await connectDB();

  const devPassword =
    process.env.DEV_SEED_PASSWORD || 'DevPass@1234';
  const passwordHash = await User.hashPassword(devPassword);

  const upsertUser = async (filter, doc) => {
    let user = await User.findOne(filter);
    if (!user) {
      user = await User.create({ ...doc, passwordHash });
    }
    return user;
  };

  // 1. Super Admin & Development Organization
  const superAdmin = await upsertUser(
    { email: 'dev.superadmin@intellicall.local' },
    {
      employeeId: 'DEV-SA-001',
      fullName: 'Dev Super Admin',
      email: 'dev.superadmin@intellicall.local',
      phone: '+919800000001',
      role: ROLES.SUPER_ADMIN,
      status: ACCOUNT_STATUS.ACTIVE,
    }
  );

  let org = await Organization.findOne({ code: 'DEV_ORG' });
  if (!org) {
    org = await Organization.create({
      name: 'IntelliCall Dev Sandbox Org',
      code: 'DEV_ORG',
      industry: 'SAAS',
      contactEmail: 'dev.ops@intellicall.local',
      contactPhone: '+919800000000',
      address: { city: 'Bengaluru', country: 'India' },
      settings: { callRecordingEnabled: true },
      createdBy: superAdmin._id,
    });
  }
  if (!superAdmin.organizationId) {
    superAdmin.organizationId = org._id;
    await superAdmin.save();
  }

  // 2. Two Branches (Bengaluru + Mumbai)
  const ensureBranch = async (code, data) => {
    let branch = await Branch.findOne({ organizationId: org._id, code });
    if (!branch) {
      branch = await Branch.create({
        organizationId: org._id,
        code,
        ...data,
        settings: { callRecordingEnabled: true, allowAutoLeadAssignment: true },
        createdBy: superAdmin._id,
      });
    }
    return branch;
  };

  const blrBranch = await ensureBranch('DEV_BLR', {
    name: 'Dev Bengaluru Branch',
    phone: '+918040000001',
    address: { city: 'Bengaluru', country: 'India' },
  });
  const mumBranch = await ensureBranch('DEV_MUM', {
    name: 'Dev Mumbai Branch',
    phone: '+912240000002',
    address: { city: 'Mumbai', country: 'India' },
  });

  // 3. All 6 Roles + Inactive Account Edge Case
  const branchAdmin = await upsertUser(
    { email: 'dev.branchadmin@intellicall.local' },
    {
      employeeId: 'DEV-BA-001',
      fullName: 'Dev Branch Admin',
      email: 'dev.branchadmin@intellicall.local',
      phone: '+919800000005',
      role: ROLES.BRANCH_ADMIN,
      organizationId: org._id,
      branchId: blrBranch._id,
      designation: 'Branch Operations Admin',
    }
  );

  const branchManager = await upsertUser(
    { email: 'dev.bm@intellicall.local' },
    {
      employeeId: 'DEV-BM-001',
      fullName: 'Dev Branch Manager',
      email: 'dev.bm@intellicall.local',
      phone: '+919800000006',
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
      branchId: blrBranch._id,
      designation: 'Branch Manager',
    }
  );

  if (!blrBranch.adminId || !blrBranch.managerId) {
    blrBranch.adminId = branchAdmin._id;
    blrBranch.managerId = branchManager._id;
    await blrBranch.save();
  }

  const teamLeader = await upsertUser(
    { email: 'dev.tl@intellicall.local' },
    {
      employeeId: 'DEV-TL-001',
      fullName: 'Dev Team Leader',
      email: 'dev.tl@intellicall.local',
      phone: '+919800000010',
      role: ROLES.TEAM_LEADER,
      organizationId: org._id,
      branchId: blrBranch._id,
      skills: ['SAAS'],
      languages: ['EN', 'HI'],
    }
  );

  const telecaller1 = await upsertUser(
    { email: 'dev.tc1@intellicall.local' },
    {
      employeeId: 'DEV-TC-001',
      fullName: 'Dev Telecaller One',
      email: 'dev.tc1@intellicall.local',
      phone: '+919800000011',
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: blrBranch._id,
      skills: ['SAAS', 'FINTECH'],
      languages: ['EN', 'HI'],
      activeLeadCount: 4,
    }
  );

  const telecaller2 = await upsertUser(
    { email: 'dev.tc2@intellicall.local' },
    {
      employeeId: 'DEV-TC-002',
      fullName: 'Dev Telecaller Two',
      email: 'dev.tc2@intellicall.local',
      phone: '+919800000012',
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: mumBranch._id,
      skills: ['ENTERPRISE'],
      languages: ['EN'],
      activeLeadCount: 2,
    }
  );

  const emp1 = await upsertUser(
    { email: 'dev.emp@intellicall.local' },
    {
      employeeId: 'DEV-EMP-001',
      fullName: 'Dev Operations Employee',
      email: 'dev.emp@intellicall.local',
      phone: '+919800000013',
      role: ROLES.EMPLOYEE,
      organizationId: org._id,
      branchId: blrBranch._id,
      activeLeadCount: 1,
    }
  );

  await upsertUser(
    { email: 'dev.inactive@intellicall.local' },
    {
      employeeId: 'DEV-EMP-INACT',
      fullName: 'Dev Inactive Employee',
      email: 'dev.inactive@intellicall.local',
      phone: '+919800000099',
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: blrBranch._id,
      status: ACCOUNT_STATUS.INACTIVE,
    }
  );

  // 4. Two Teams
  const ensureTeam = async (branchId, code, data) => {
    let team = await Team.findOne({ organizationId: org._id, branchId, code });
    if (!team) {
      team = await Team.create({
        organizationId: org._id,
        branchId,
        code,
        ...data,
        createdBy: superAdmin._id,
      });
    }
    return team;
  };

  const alphaTeam = await ensureTeam(blrBranch._id, 'DEV_ALPHA', {
    name: 'Dev Alpha Outbound',
    teamLeaderId: teamLeader._id,
  });
  await ensureTeam(mumBranch._id, 'DEV_BETA', {
    name: 'Dev Beta Enterprise',
  });

  if (!teamLeader.teamId) {
    teamLeader.teamId = alphaTeam._id;
    await teamLeader.save();
  }
  if (!telecaller1.teamId) {
    telecaller1.teamId = alphaTeam._id;
    await telecaller1.save();
  }
  if (!emp1.teamId) {
    emp1.teamId = alphaTeam._id;
    await emp1.save();
  }

  // 5. Central TelephonyConfig (2 Central Virtual Numbers) & Extensions
  let telephonyCfg = await TelephonyConfig.findOne({ organizationId: org._id });
  if (!telephonyCfg) {
    telephonyCfg = await TelephonyConfig.create({
      organizationId: org._id,
      activeProvider: TELEPHONY_PROVIDERS.MOCK,
      asterisk: {
        ariAppName: 'intellicall-stasis',
        stunServers: ['stun:stun.l.google.com:19302'],
        connectionStatus: 'NOT_CONFIGURED',
      },
      centralInboundNumber: {
        number: '+918040009001',
        label: 'Central Inbound Line',
        isActive: true,
        routingMode: 'QUEUE',
        defaultBranchId: blrBranch._id,
      },
      centralOutboundNumber: {
        number: '+918040009002',
        label: 'Central Outbound Caller ID',
        isActive: true,
        routingMode: 'BRANCH_DEFAULT',
        defaultBranchId: blrBranch._id,
      },
      updatedBy: superAdmin._id,
    });
  }

  const ensureExtension = async (user, extensionNumber, status = EXTENSION_STATUS.ACTIVE) => {
    let ext = await Extension.findOne({ organizationId: org._id, extensionNumber });
    if (!ext) {
      ext = await Extension.create({
        organizationId: org._id,
        branchId: user ? user.branchId : blrBranch._id,
        userId: status === EXTENSION_STATUS.ACTIVE && user ? user._id : null,
        extensionNumber,
        sipUsername: `devorg_${extensionNumber}`,
        sipSecret: crypto.randomBytes(12).toString('hex'),
        displayName: user ? user.fullName : `Recycled ${extensionNumber}`,
        webrtcEnabled: true,
        status,
        assignmentHistory: [
          {
            userId: user?._id || null,
            assignedBy: superAdmin._id,
            action: status === EXTENSION_STATUS.ACTIVE ? 'ASSIGNED' : 'DEACTIVATED',
            reason: 'Dev sample dataset',
          },
        ],
        createdBy: superAdmin._id,
        updatedBy: superAdmin._id,
      });
    }
    if (status === EXTENSION_STATUS.ACTIVE && user && !user.extensionNumber) {
      user.extensionNumber = ext.extensionNumber;
      user.extensionId = ext._id;
      await user.save();
    }
    return ext;
  };

  await ensureExtension(telecaller1, '1001', EXTENSION_STATUS.ACTIVE);
  await ensureExtension(telecaller2, '1002', EXTENSION_STATUS.ACTIVE);
  await ensureExtension(emp1, '1003', EXTENSION_STATUS.ACTIVE);
  await ensureExtension(teamLeader, '1004', EXTENSION_STATUS.ACTIVE);
  await ensureExtension(null, '1099', EXTENSION_STATUS.INACTIVE);

  // 6. Customers (Active, Converted, DND, Potential Duplicate)
  const ensureCustomer = async (customerCode, data) => {
    let cust = await Customer.findOne({ organizationId: org._id, customerCode });
    if (!cust) {
      cust = await Customer.create({
        customerCode,
        organizationId: org._id,
        normalizedPhone: normalizePhone(data.primaryPhone),
        source: CUSTOMER_SOURCE.MANUAL,
        customerType: CUSTOMER_TYPE.BUSINESS,
        status: CUSTOMER_STATUS.ACTIVE,
        createdBy: superAdmin._id,
        ...data,
      });
    }
    return cust;
  };

  const cust1 = await ensureCustomer('DEV-CUS-001', {
    branchId: blrBranch._id,
    assignedTo: telecaller1._id,
    name: 'Sample Customer Alpha',
    primaryPhone: '+919811100001',
    email: 'sample.alpha@example.test',
    company: 'Alpha Dev Corp',
    tags: ['ENTERPRISE', 'SAAS'],
  });
  const cust2 = await ensureCustomer('DEV-CUS-002', {
    branchId: mumBranch._id,
    assignedTo: telecaller2._id,
    name: 'Sample Customer Beta',
    primaryPhone: '+919811100002',
    email: 'sample.beta@example.test',
    company: 'Beta Dev Pvt Ltd',
    status: CUSTOMER_STATUS.CONVERTED,
  });
  const cust3Dnd = await ensureCustomer('DEV-CUS-003', {
    branchId: blrBranch._id,
    assignedTo: emp1._id,
    name: 'Do-Not-Call Prospect',
    primaryPhone: '+919811100003',
    email: 'dnd.prospect@example.test',
    company: 'Quiet Logistics Ltd',
    status: CUSTOMER_STATUS.DO_NOT_CALL,
    preferences: { doNotDisturb: true, preferredChannel: 'EMAIL' },
  });
  await ensureCustomer('DEV-CUS-004', {
    branchId: blrBranch._id,
    assignedTo: telecaller1._id,
    name: 'Sample Customer Alpha (Alt Contact)',
    primaryPhone: '+919811100099',
    email: 'sample.alpha@example.test',
    company: 'Alpha Dev Corp',
    potentialDuplicateOf: cust1._id,
    duplicateReviewStatus: DUPLICATE_REVIEW_STATUS.FLAGGED,
  });

  // 7. Leads Across All 10 Statuses
  const ensureLead = async (leadCode, data) => {
    let lead = await Lead.findOne({ organizationId: org._id, leadCode });
    if (!lead) {
      lead = await Lead.create({
        leadCode,
        organizationId: org._id,
        source: LEAD_SOURCE.WEBSITE,
        priority: LEAD_PRIORITY.HIGH,
        status: LEAD_STATUS.ASSIGNED,
        createdBy: superAdmin._id,
        ...data,
      });
    }
    return lead;
  };

  const lead1 = await ensureLead('DEV-LD-001', {
    branchId: blrBranch._id,
    customerId: cust1._id,
    assignedTo: telecaller1._id,
    assignedTeamId: alphaTeam._id,
    title: '[DEV] Enterprise Cloud Dialer Demo',
    status: LEAD_STATUS.INTERESTED,
    expectedValue: 250000,
    priorityScore: 86,
  });
  const leadCases = [
    ['DEV-LD-002', { branchId: mumBranch._id, customerId: cust2._id, assignedTo: telecaller2._id, title: '[DEV] Multi-Branch CRM Rollout', status: LEAD_STATUS.CONVERTED, expectedValue: 500000, convertedAt: new Date() }],
    ['DEV-LD-003', { branchId: blrBranch._id, customerId: cust1._id, title: '[DEV] Unassigned Inbound Queue Lead', status: LEAD_STATUS.NEW, priority: LEAD_PRIORITY.URGENT, source: LEAD_SOURCE.INBOUND_CALL }],
    ['DEV-LD-004', { branchId: blrBranch._id, customerId: cust1._id, assignedTo: telecaller1._id, assignedTeamId: alphaTeam._id, title: '[DEV] Qualified 100-Seat Renewal', status: LEAD_STATUS.QUALIFIED, expectedValue: 400000 }],
    ['DEV-LD-005', { branchId: blrBranch._id, customerId: cust1._id, assignedTo: emp1._id, assignedTeamId: alphaTeam._id, title: '[DEV] Onboarding Support Follow-up', status: LEAD_STATUS.FOLLOW_UP, nextFollowUpAt: new Date(Date.now() - 3600_000) }],
    ['DEV-LD-006', { branchId: blrBranch._id, customerId: cust3Dnd._id, assignedTo: telecaller1._id, title: '[DEV] Cold Campaign Contacted', status: LEAD_STATUS.CONTACTED, source: LEAD_SOURCE.CAMPAIGN }],
    ['DEV-LD-007', { branchId: mumBranch._id, customerId: cust2._id, assignedTo: telecaller2._id, title: '[DEV] Legacy PBX Lost Deal', status: LEAD_STATUS.LOST, lostReason: 'Budget frozen for Q4' }],
    ['DEV-LD-008', { branchId: blrBranch._id, customerId: cust1._id, assignedTo: telecaller1._id, title: '[DEV] Closed Pilot Deal', status: LEAD_STATUS.CLOSED }],
  ];
  for (const [code, data] of leadCases) {
    await ensureLead(code, data);
  }

  const existingAssign = await LeadAssignment.findOne({ organizationId: org._id, leadId: lead1._id });
  if (!existingAssign) {
    await LeadAssignment.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      leadId: lead1._id,
      assignedTo: telecaller1._id,
      assignedBy: teamLeader._id,
      teamId: alphaTeam._id,
      mode: ASSIGNMENT_MODE.AUTO,
      reason: 'Seeded auto-assignment demo',
    });
  }

  // 8. Calls (Outbound Mock Completed + Recording + AI Analysis, Internal WebRTC, Inbound Mock, No Answer)
  let call1 = await Call.findOne({ organizationId: org._id, callCode: 'DEV-CALL-001' });
  if (!call1) {
    call1 = await Call.create({
      callCode: 'DEV-CALL-001',
      organizationId: org._id,
      branchId: blrBranch._id,
      leadId: lead1._id,
      customerId: cust1._id,
      callerId: telecaller1._id,
      callerExtension: '1001',
      direction: CALL_DIRECTION.OUTBOUND,
      callCategory: CALL_CATEGORY.MOCK,
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      providerCallSid: 'DEV_MOCK_SID_001',
      callerNumber: '+918040009002',
      customerNumber: cust1.primaryPhone,
      status: CALL_STATUS.COMPLETED,
      outcome: CALL_OUTCOME.INTERESTED,
      durationSeconds: 145,
      recordingEnabled: true,
      notes: 'Positive discovery call — requested pricing deck.',
      createdBy: telecaller1._id,
    });
  }

  if (!(await Call.findOne({ organizationId: org._id, callCode: 'DEV-CALL-INT-002' }))) {
    await Call.create({
      callCode: 'DEV-CALL-INT-002',
      organizationId: org._id,
      branchId: blrBranch._id,
      callerId: telecaller1._id,
      calleeUserId: emp1._id,
      callerExtension: '1001',
      calleeExtension: '1003',
      direction: CALL_DIRECTION.INTERNAL,
      callCategory: CALL_CATEGORY.INTERNAL_WEBRTC,
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      providerCallSid: 'DEV_WEBRTC_SID_002',
      callerNumber: '1001',
      customerNumber: '1003',
      status: CALL_STATUS.COMPLETED,
      durationSeconds: 64,
      notes: 'Internal handoff between Ext 1001 and Ext 1003',
      createdBy: telecaller1._id,
    });
  }

  if (!(await Call.findOne({ organizationId: org._id, callCode: 'DEV-CALL-INB-003' }))) {
    await Call.create({
      callCode: 'DEV-CALL-INB-003',
      organizationId: org._id,
      branchId: blrBranch._id,
      leadId: lead1._id,
      customerId: cust1._id,
      callerId: telecaller1._id,
      direction: CALL_DIRECTION.INBOUND,
      callCategory: CALL_CATEGORY.MOCK,
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      providerCallSid: 'DEV_INB_SID_003',
      callerNumber: '+918040009001',
      customerNumber: cust1.primaryPhone,
      status: CALL_STATUS.NO_ANSWER,
      outcome: CALL_OUTCOME.NOT_ANSWERED,
      durationSeconds: 0,
      createdBy: telecaller1._id,
    });
  }

  if (!(await CallRecording.findOne({ callId: call1._id }))) {
    const rec = await CallRecording.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      callId: call1._id,
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      providerRecordingSid: 'DEV_REC_001',
      storageProvider: 'local-ref',
      storageRef: `ref://local-ref/${org._id}/${call1._id}/DEV_REC_001`,
      durationSeconds: 145,
      status: RECORDING_STATUS.AVAILABLE,
      consentRecorded: true,
    });
    call1.recordingId = rec._id;
    await call1.save();
  }

  if (!(await CallAnalysis.findOne({ callId: call1._id }))) {
    await CallAnalysis.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      callId: call1._id,
      customerId: cust1._id,
      leadId: lead1._id,
      status: ANALYSIS_STATUS.COMPLETED,
      provider: 'DEV_SEED_SAMPLE',
      isSimulatedSource: true,
      summary: 'Customer interested in 100-seat enterprise plan; requested formal proposal by Friday.',
      sentiment: SENTIMENT_VALUES.POSITIVE,
      sentimentScore: 0.85,
      customerIntent: 'PURCHASE_EVALUATION',
      requirements: ['Asterisk WebRTC extensions', 'Multi-branch reporting'],
      objections: ['Needs SSO timeline confirmation'],
      promisedActions: ['Send enterprise proposal PDF'],
      recommendedNextAction: 'Follow up with pricing deck & technical walkthrough',
      qualityScore: 88,
      requestedBy: telecaller1._id,
      completedAt: new Date(),
    });
  }

  if (!(await CustomerMemory.findOne({ organizationId: org._id, customerId: cust1._id }))) {
    await CustomerMemory.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      customerId: cust1._id,
      previousOutcomes: [{ callId: call1._id, outcome: CALL_OUTCOME.INTERESTED, occurredAt: new Date() }],
      requirements: [{ text: 'Asterisk WebRTC browser dialing for 100 agents', sourceType: 'CALL_ANALYSIS', sourceId: call1._id }],
      objections: [{ text: 'Budget sign-off required from CFO', sourceType: 'CALL_ANALYSIS', sourceId: call1._id }],
      pendingActions: [{ scheduledAt: new Date(Date.now() + 86400_000), notes: 'Send enterprise proposal PDF', priority: 'HIGH' }],
      lastSyncedAt: new Date(),
    });
  }

  // 9. Follow-ups (Pending + Overdue + Completed)
  const fuCases = [
    { key: `dev-fu-pending:${lead1._id}`, status: FOLLOWUP_STATUS.PENDING, offsetMs: 24 * 3600_000, notes: '[DEV] Pending pricing callback' },
    { key: `dev-fu-overdue:${lead1._id}`, status: FOLLOWUP_STATUS.OVERDUE, offsetMs: -12 * 3600_000, notes: '[DEV] Overdue technical follow-up' },
    { key: `dev-fu-done:${lead1._id}`, status: FOLLOWUP_STATUS.COMPLETED, offsetMs: -48 * 3600_000, notes: '[DEV] Completed discovery check-in' },
  ];
  for (const fc of fuCases) {
    if (!(await FollowUp.findOne({ dedupeKey: fc.key }))) {
      await FollowUp.create({
        organizationId: org._id,
        branchId: blrBranch._id,
        leadId: lead1._id,
        customerId: cust1._id,
        callId: call1._id,
        assignedTo: telecaller1._id,
        createdBy: telecaller1._id,
        scheduledAt: new Date(Date.now() + fc.offsetMs),
        priority: FOLLOWUP_PRIORITY.HIGH,
        status: fc.status,
        ...(fc.status === FOLLOWUP_STATUS.COMPLETED ? { completedAt: new Date() } : {}),
        notes: fc.notes,
        dedupeKey: fc.key,
      });
    }
  }

  // 10. Tasks (TODO, IN_PROGRESS, COMPLETED)
  const taskTitles = [
    { title: '[DEV] Prepare onboarding checklist', status: TASK_STATUS.TODO, assignee: telecaller1._id },
    { title: '[DEV] Verify Asterisk PJSIP trunk config', status: TASK_STATUS.IN_PROGRESS, assignee: emp1._id },
    { title: '[DEV] Complete Q4 branch audit', status: TASK_STATUS.COMPLETED, assignee: branchAdmin._id },
  ];
  for (const t of taskTitles) {
    if (!(await Task.findOne({ organizationId: org._id, title: t.title }))) {
      await Task.create({
        organizationId: org._id,
        branchId: blrBranch._id,
        assignedTo: t.assignee,
        createdBy: teamLeader._id,
        relatedLeadId: lead1._id,
        relatedCustomerId: cust1._id,
        title: t.title,
        priority: TASK_PRIORITY.MEDIUM,
        status: t.status,
        dueDate: new Date(Date.now() + 48 * 3600_000),
      });
    }
  }

  // 11. Notifications & Audit Log
  if (!(await Notification.findOne({ dedupeKey: `dev-seed-notif:${telecaller1._id}` }))) {
    await Notification.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      recipientId: telecaller1._id,
      type: NOTIFICATION_TYPES.LEAD_ASSIGNED,
      title: 'Lead DEV-LD-001 assigned to you',
      message: '[DEV] Enterprise Cloud Dialer Demo is ready for outreach.',
      entityType: 'Lead',
      entityId: lead1._id,
      dedupeKey: `dev-seed-notif:${telecaller1._id}`,
    });
  }

  if (!(await AuditLog.findOne({ organizationId: org._id, action: 'DEV_DATASET_SEEDED' }))) {
    await AuditLog.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      actorId: superAdmin._id,
      actorRole: ROLES.SUPER_ADMIN,
      action: 'DEV_DATASET_SEEDED',
      entityType: 'Organization',
      entityId: org._id,
      metadata: { scope: 'FULL_MY_CONNECT_SAMPLE' },
    });
  }

  const [usersCount, branchesCount, teamsCount, extCount, custCount, leadCount, callCount, fuCount, taskCount] =
    await Promise.all([
      User.countDocuments({ organizationId: org._id }),
      Branch.countDocuments({ organizationId: org._id }),
      Team.countDocuments({ organizationId: org._id }),
      Extension.countDocuments({ organizationId: org._id }),
      Customer.countDocuments({ organizationId: org._id }),
      Lead.countDocuments({ organizationId: org._id }),
      Call.countDocuments({ organizationId: org._id }),
      FollowUp.countDocuments({ organizationId: org._id }),
      Task.countDocuments({ organizationId: org._id }),
    ]);

  console.info('[SEED] Comprehensive sample dataset ready in database:', env.dbName);
  console.info('[SEED] Counts:', {
    users: usersCount,
    branches: branchesCount,
    teams: teamsCount,
    extensions: extCount,
    customers: custCount,
    leads: leadCount,
    calls: callCount,
    followUps: fuCount,
    tasks: taskCount,
  });
  console.info('[SEED] Demo login password:', devPassword);
  console.info('[SEED] Accounts:', {
    SUPER_ADMIN: 'dev.superadmin@intellicall.local',
    BRANCH_ADMIN: 'dev.branchadmin@intellicall.local',
    BRANCH_MANAGER: 'dev.bm@intellicall.local',
    TEAM_LEADER: 'dev.tl@intellicall.local',
    TELECALLER: 'dev.tc1@intellicall.local (Ext 1001) / dev.tc2@intellicall.local (Ext 1002)',
    EMPLOYEE: 'dev.emp@intellicall.local (Ext 1003)',
    INACTIVE_ACCOUNT: 'dev.inactive@intellicall.local',
  });

  await disconnectDB();
};

runDevSeed().catch(async (error) => {
  console.error('[SEED] Failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
