import crypto from 'node:crypto';
import { connectDB, disconnectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { CALL_DIRECTION, CALL_STATUS, TELEPHONY_PROVIDERS } from '../constants/call.js';
import { CUSTOMER_SOURCE, CUSTOMER_STATUS } from '../constants/customer.js';
import { FOLLOWUP_PRIORITY, FOLLOWUP_STATUS } from '../constants/followUp.js';
import { LEAD_PRIORITY, LEAD_SOURCE, LEAD_STATUS } from '../constants/lead.js';
import { ROLES } from '../constants/roles.js';
import { TASK_PRIORITY, TASK_STATUS } from '../constants/task.js';
import { Branch } from '../models/Branch.model.js';
import { Call } from '../models/Call.model.js';
import { Customer } from '../models/Customer.model.js';
import { FollowUp } from '../models/FollowUp.model.js';
import { Lead } from '../models/Lead.model.js';
import { Organization } from '../models/Organization.model.js';
import { Task } from '../models/Task.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { normalizePhone } from '../utils/phone.js';

/**
 * Optional idempotent development seed script.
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
    process.env.DEV_SEED_PASSWORD ||
    `Dev_${crypto.randomBytes(6).toString('hex')}!1`;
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

  // 2. Two Branches
  const ensureBranch = async (code, data) => {
    let branch = await Branch.findOne({ organizationId: org._id, code });
    if (!branch) {
      branch = await Branch.create({
        organizationId: org._id,
        code,
        ...data,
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

  // 3. Employees, Team Leader & Telecallers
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
    }
  );

  await upsertUser(
    { email: 'dev.emp@intellicall.local' },
    {
      employeeId: 'DEV-EMP-001',
      fullName: 'Dev Operations Employee',
      email: 'dev.emp@intellicall.local',
      phone: '+919800000013',
      role: ROLES.EMPLOYEE,
      organizationId: org._id,
      branchId: blrBranch._id,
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

  // 5. Sample Customers, Leads, Simulated Calls, Follow-ups, and Tasks
  const ensureCustomer = async (customerCode, data) => {
    let cust = await Customer.findOne({ organizationId: org._id, customerCode });
    if (!cust) {
      cust = await Customer.create({
        customerCode,
        organizationId: org._id,
        normalizedPhone: normalizePhone(data.primaryPhone),
        source: CUSTOMER_SOURCE.MANUAL,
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
  });
  const cust2 = await ensureCustomer('DEV-CUS-002', {
    branchId: mumBranch._id,
    assignedTo: telecaller2._id,
    name: 'Sample Customer Beta',
    primaryPhone: '+919811100002',
    email: 'sample.beta@example.test',
    company: 'Beta Dev Pvt Ltd',
  });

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
  });
  await ensureLead('DEV-LD-002', {
    branchId: mumBranch._id,
    customerId: cust2._id,
    assignedTo: telecaller2._id,
    title: '[DEV] Multi-Branch CRM Rollout',
  });

  let call1 = await Call.findOne({
    organizationId: org._id,
    callCode: 'DEV-CALL-001',
  });
  if (!call1) {
    call1 = await Call.create({
      callCode: 'DEV-CALL-001',
      organizationId: org._id,
      branchId: blrBranch._id,
      leadId: lead1._id,
      customerId: cust1._id,
      callerId: telecaller1._id,
      direction: CALL_DIRECTION.OUTBOUND,
      provider: TELEPHONY_PROVIDERS.MOCK,
      isSimulated: true,
      providerCallSid: 'DEV_MOCK_SID_001',
      callerNumber: '+918040000001',
      customerNumber: cust1.primaryPhone,
      status: CALL_STATUS.COMPLETED,
      durationSeconds: 90,
      createdBy: telecaller1._id,
    });
  }

  const dedupeKey = `dev-seed-followup:${lead1._id.toString()}`;
  const existingFollowUp = await FollowUp.findOne({ dedupeKey });
  if (!existingFollowUp) {
    await FollowUp.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      leadId: lead1._id,
      customerId: cust1._id,
      callId: call1._id,
      assignedTo: telecaller1._id,
      createdBy: telecaller1._id,
      scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      priority: FOLLOWUP_PRIORITY.HIGH,
      status: FOLLOWUP_STATUS.PENDING,
      notes: '[DEV] Follow up after demo',
      dedupeKey,
    });
  }

  const existingTask = await Task.findOne({
    organizationId: org._id,
    title: '[DEV] Prepare onboarding checklist',
  });
  if (!existingTask) {
    await Task.create({
      organizationId: org._id,
      branchId: blrBranch._id,
      assignedTo: telecaller1._id,
      createdBy: teamLeader._id,
      relatedLeadId: lead1._id,
      relatedCustomerId: cust1._id,
      title: '[DEV] Prepare onboarding checklist',
      priority: TASK_PRIORITY.MEDIUM,
      status: TASK_STATUS.TODO,
      dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
    });
  }

  console.info('[SEED] Development sample dataset ready in database:', env.dbName);
  if (!process.env.DEV_SEED_PASSWORD) {
    console.info('[SEED] Generated dev password for seeded users:', devPassword);
  }
  await disconnectDB();
};

runDevSeed().catch(async (error) => {
  console.error('[SEED] Failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
