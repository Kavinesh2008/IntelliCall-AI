import { connectDB, disconnectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { CUSTOMER_SOURCE, CUSTOMER_STATUS, CUSTOMER_TYPE } from '../constants/customer.js';
import { LEAD_PRIORITY, LEAD_SOURCE, LEAD_STATUS } from '../constants/lead.js';
import { ROLES } from '../constants/roles.js';
import { Branch } from '../models/Branch.model.js';
import { Customer } from '../models/Customer.model.js';
import { Lead } from '../models/Lead.model.js';
import { Organization } from '../models/Organization.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { normalizePhone } from '../utils/phone.js';

/**
 * Clean idempotent development-only demonstration seed:
 * - BRANCH1: Coimbatore Central
 * - BRANCH2: Bengaluru North
 * - BRANCH3: Chennai South
 * Prepared for execution when MongoDB is available. Strictly blocked in production.
 */
const runCleanDemoSeed = async () => {
  if (env.isProduction || process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development demonstration seed in production.');
  }

  validateEnv();
  await connectDB();

  const password = process.env.DEV_SEED_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error('Set DEV_SEED_PASSWORD (>= 12 chars) in environment before running seedDemoBranches.');
  }
  const passwordHash = await User.hashPassword(password);

  const upsertUser = async (email, doc) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ ...doc, email, passwordHash });
    }
    return user;
  };

  const superAdmin = await upsertUser('kavin.kumar@intellicall.local', {
    employeeId: 'IC-SA-001',
    fullName: 'Mr. Kavin Kumar',
    phone: '+919842200001',
    role: ROLES.SUPER_ADMIN,
    status: ACCOUNT_STATUS.ACTIVE,
  });

  let org = await Organization.findOne({ code: 'INTELLICALL_DEMO' });
  if (!org) {
    org = await Organization.create({
      name: 'IntelliCall Enterprise India',
      code: 'INTELLICALL_DEMO',
      industry: 'SAAS',
      contactEmail: 'admin@intellicall.local',
      contactPhone: '+914224000100',
      address: { city: 'Coimbatore', state: 'Tamil Nadu', country: 'India' },
      createdBy: superAdmin._id,
    });
  }
  if (!superAdmin.organizationId) {
    superAdmin.organizationId = org._id;
    await superAdmin.save();
  }

  const ensureBranch = async (code, name, city, state, phone) => {
    let branch = await Branch.findOne({ organizationId: org._id, code });
    if (!branch) {
      branch = await Branch.create({
        organizationId: org._id,
        code,
        name,
        phone,
        address: { city, state, country: 'India' },
        settings: { callRecordingEnabled: true, allowAutoLeadAssignment: true },
        createdBy: superAdmin._id,
      });
    }
    return branch;
  };

  const branch1 = await ensureBranch('BRANCH1', 'Coimbatore Central', 'Coimbatore', 'Tamil Nadu', '+914224001001');
  const branch2 = await ensureBranch('BRANCH2', 'Bengaluru North', 'Bengaluru', 'Karnataka', '+918040002001');
  const branch3 = await ensureBranch('BRANCH3', 'Chennai South', 'Chennai', 'Tamil Nadu', '+914440003001');

  const branchAdmin1 = await upsertUser('arjun.raj@intellicall.local', {
    employeeId: 'IC-BA-001',
    fullName: 'Mr. Arjun Raj',
    phone: '+919842200002',
    role: ROLES.BRANCH_ADMIN,
    organizationId: org._id,
    branchId: branch1._id,
    designation: 'Branch Administrator',
  });
  if (!branch1.adminId) {
    branch1.adminId = branchAdmin1._id;
    await branch1.save();
  }

  const teamLeader = await upsertUser('divya.s@intellicall.local', {
    employeeId: 'IC-TL-001',
    fullName: 'Ms. Divya S.',
    phone: '+919842200003',
    role: ROLES.TEAM_LEADER,
    organizationId: org._id,
    branchId: branch1._id,
  });

  const telecaller = await upsertUser('sanjay.r@intellicall.local', {
    employeeId: 'IC-TC-001',
    fullName: 'Mr. Sanjay R.',
    phone: '+919842200004',
    role: ROLES.TELECALLER,
    organizationId: org._id,
    branchId: branch1._id,
    extensionNumber: '1001',
  });

  let team = await Team.findOne({ organizationId: org._id, branchId: branch1._id, code: 'CBE_DESK' });
  if (!team) {
    team = await Team.create({
      organizationId: org._id,
      branchId: branch1._id,
      code: 'CBE_DESK',
      name: 'Coimbatore Customer Desk',
      teamLeaderId: teamLeader._id,
      createdBy: branchAdmin1._id,
    });
  }

  if (!teamLeader.teamId) {
    teamLeader.teamId = team._id;
    await teamLeader.save();
  }
  if (!telecaller.teamId) {
    telecaller.teamId = team._id;
    await telecaller.save();
  }

  const ensureCustomerAndLead = async (customerCode, name, phone, leadCode, title, branchId, status) => {
    const normalizedPhone = normalizePhone(phone);
    let customer = await Customer.findOne({ organizationId: org._id, customerCode });
    if (!customer) {
      customer = await Customer.create({
        organizationId: org._id,
        branchId,
        customerCode,
        name,
        primaryPhone: phone,
        normalizedPhone,
        customerType: CUSTOMER_TYPE.INDIVIDUAL,
        source: CUSTOMER_SOURCE.WEBSITE,
        status: CUSTOMER_STATUS.ACTIVE,
        assignedTo: telecaller._id,
        createdBy: branchAdmin1._id,
      });
    }
    const existingLead = await Lead.findOne({ organizationId: org._id, leadCode });
    if (!existingLead) {
      await Lead.create({
        organizationId: org._id,
        branchId,
        customerId: customer._id,
        leadCode,
        title,
        source: LEAD_SOURCE.WEBSITE,
        priority: LEAD_PRIORITY.HIGH,
        status,
        assignedTo: telecaller._id,
        teamId: team._id,
        createdBy: branchAdmin1._id,
      });
    }
  };

  await ensureCustomerAndLead(
    'CUST-101',
    'Ms. Priya Sharma',
    '+919842210450',
    'LEAD-101',
    'Business Software Enquiry',
    branch1._id,
    LEAD_STATUS.ASSIGNED
  );
  await ensureCustomerAndLead(
    'CUST-102',
    'Mr. Rahul Kumar',
    '+919880011220',
    'LEAD-102',
    'Customer Onboarding Request',
    branch2._id,
    LEAD_STATUS.FOLLOW_UP
  );
  await ensureCustomerAndLead(
    'CUST-103',
    'Ms. Divya S.',
    '+919840022330',
    'LEAD-103',
    'Service Renewal Discussion',
    branch3._id,
    LEAD_STATUS.INTERESTED
  );

  await disconnectDB();
  console.log('[DEMO_SEED] Clean 3-branch demonstration dataset ready:', {
    branches: [branch1.code, branch2.code, branch3.code],
  });
};

runCleanDemoSeed().catch(async (err) => {
  console.error('[DEMO_SEED] Failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
