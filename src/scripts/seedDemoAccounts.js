import { connectDB, disconnectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/accountStatus.js';
import { BRANCH_STATUS } from '../constants/branch.js';
import { CUSTOMER_SOURCE, CUSTOMER_STATUS, CUSTOMER_TYPE } from '../constants/customer.js';
import { LEAD_PRIORITY, LEAD_SOURCE, LEAD_STATUS } from '../constants/lead.js';
import { ORGANIZATION_STATUS } from '../constants/organization.js';
import { ROLES } from '../constants/roles.js';
import { TEAM_STATUS } from '../constants/team.js';
import { Branch } from '../models/Branch.model.js';
import { Customer } from '../models/Customer.model.js';
import { Lead } from '../models/Lead.model.js';
import { Organization } from '../models/Organization.model.js';
import { Team } from '../models/Team.model.js';
import { User } from '../models/User.model.js';
import { normalizePhone } from '../utils/phone.js';

const DEMO_ACCOUNTS = [
  {
    role: ROLES.SUPER_ADMIN,
    employeeId: 'DEMO-SA-001',
    fullName: 'Vikram Menon (Demo Super Admin)',
    email: 'superadmin.demo@intellicall.local',
    password: process.env.DEMO_SUPERADMIN_PASSWORD || 'Super@123',
    phone: '+919800010001',
    designation: 'Organization Super Admin',
    canMakeCalls: false,
    isAvailableForLeads: false,
  },
  {
    role: ROLES.BRANCH_ADMIN,
    employeeId: 'DEMO-BA-001',
    fullName: 'Meera Krishnan (Demo Branch Admin)',
    email: 'branchadmin.demo@intellicall.local',
    password: process.env.DEMO_BRANCHADMIN_PASSWORD || 'Branch@123',
    phone: '+919800010002',
    designation: 'Branch Operations Admin',
    canMakeCalls: false,
    isAvailableForLeads: false,
  },
  {
    role: ROLES.BRANCH_MANAGER,
    employeeId: 'DEMO-BM-001',
    fullName: 'Karthik Sundaram (Demo Branch Manager)',
    email: 'manager.demo@intellicall.local',
    password: process.env.DEMO_MANAGER_PASSWORD || 'Manager@123',
    phone: '+919800010003',
    designation: 'Branch Manager',
    canMakeCalls: false,
    isAvailableForLeads: false,
  },
  {
    role: ROLES.TEAM_LEADER,
    employeeId: 'DEMO-TL-001',
    fullName: 'Rohan Kapoor (Demo Team Leader)',
    email: 'teamleader.demo@intellicall.local',
    password: process.env.DEMO_TEAMLEADER_PASSWORD || 'Leader@123',
    phone: '+919800010004',
    designation: 'Inside Sales Team Leader',
    canMakeCalls: false,
    isAvailableForLeads: true,
    needsTeam: true,
  },
  {
    role: ROLES.TELECALLER,
    employeeId: 'DEMO-TC-001',
    fullName: 'Priya Nair (Demo Telecaller)',
    email: 'telecaller.demo@intellicall.local',
    password: process.env.DEMO_TELECALLER_PASSWORD || 'Caller@123',
    phone: '+919800010005',
    designation: 'Senior Telecaller',
    extensionNumber: '2001',
    canMakeCalls: true,
    isAvailableForLeads: true,
    needsTeam: true,
  },
  {
    role: ROLES.EMPLOYEE,
    employeeId: 'DEMO-EMP-001',
    fullName: 'Siddharth Rao (Demo Employee)',
    email: 'employee.demo@intellicall.local',
    password: process.env.DEMO_EMPLOYEE_PASSWORD || 'Employee@123',
    phone: '+919800010006',
    designation: 'CRM Operations Specialist',
    canMakeCalls: false,
    isAvailableForLeads: false,
    needsTeam: true,
  },
];

const runDemoSeed = async () => {
  if (env.isProduction || process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed script in production environment.');
  }
  const demoFlagEnabled =
    process.env.ENABLE_DEMO_SEED === 'true' ||
    process.argv.includes('--enable-demo');
  if (!demoFlagEnabled) {
    throw new Error(
      'Demo seeding requires ENABLE_DEMO_SEED=true or --enable-demo flag.'
    );
  }

  validateEnv();
  await connectDB();

  // Safely migrate legacy global role_1 partial index if present so DEMO_ORG can have its own Super Admin
  try {
    const indexes = await User.collection.indexes();
    const legacyRoleIndex = indexes.find((idx) => idx.name === 'role_1');
    if (legacyRoleIndex) {
      await User.collection.dropIndex('role_1');
      await User.syncIndexes();
    }
  } catch {
    // Non-fatal if index doesn't exist
  }

  // 1. Ensure Demo Super Admin first (needed for Organization.createdBy)
  const saSpec = DEMO_ACCOUNTS[0];
  let superAdminUser = await User.findOne({ email: saSpec.email.toLowerCase() });
  let saAction = 'EXISTING';
  if (!superAdminUser) {
    const passwordHash = await User.hashPassword(saSpec.password);
    superAdminUser = await User.create({
      employeeId: saSpec.employeeId,
      fullName: saSpec.fullName,
      email: saSpec.email.toLowerCase(),
      passwordHash,
      phone: saSpec.phone,
      role: saSpec.role,
      organizationId: null,
      branchId: null,
      teamId: null,
      designation: saSpec.designation,
      canMakeCalls: saSpec.canMakeCalls,
      isAvailableForLeads: saSpec.isAvailableForLeads,
      isDemoAccount: true,
      emailVerified: true,
      invitationStatus: 'ACCEPTED',
      invitationAcceptedAt: new Date(),
      status: ACCOUNT_STATUS.ACTIVE,
    });
    saAction = 'CREATED';
  }

  // 2. Demo Organization
  let demoOrg = await Organization.findOne({ code: 'DEMO_ORG' });
  if (!demoOrg) {
    demoOrg = await Organization.create({
      name: 'IntelliCall Hackathon Demo Org',
      code: 'DEMO_ORG',
      industry: 'SAAS',
      contactEmail: 'superadmin.demo@intellicall.local',
      contactPhone: '+918040009000',
      status: ORGANIZATION_STATUS.ACTIVE,
      address: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
      settings: { callRecordingEnabled: true, allowAutoLeadAssignment: true },
      createdBy: superAdminUser._id,
    });
  }
  if (!superAdminUser.organizationId) {
    superAdminUser.organizationId = demoOrg._id;
    await superAdminUser.save();
  }

  // 3. Demo Branch
  let demoBranch = await Branch.findOne({
    organizationId: demoOrg._id,
    code: 'DEMO_BLR',
  });
  if (!demoBranch) {
    demoBranch = await Branch.create({
      organizationId: demoOrg._id,
      name: 'Bengaluru Demo Branch',
      code: 'DEMO_BLR',
      email: 'branchadmin.demo@intellicall.local',
      phone: '+918040009001',
      status: BRANCH_STATUS.ACTIVE,
      address: { city: 'Bengaluru', state: 'Karnataka', country: 'India' },
      settings: { callRecordingEnabled: true, allowAutoLeadAssignment: true },
      createdBy: superAdminUser._id,
    });
  }

  // 4. Demo Team
  let demoTeam = await Team.findOne({
    organizationId: demoOrg._id,
    branchId: demoBranch._id,
    code: 'DEMO_ALPHA',
  });
  if (!demoTeam) {
    demoTeam = await Team.create({
      organizationId: demoOrg._id,
      branchId: demoBranch._id,
      name: 'Demo Alpha Telecalling Team',
      code: 'DEMO_ALPHA',
      description: 'Dedicated hackathon demo team for telecalling evaluation',
      status: TEAM_STATUS.ACTIVE,
      createdBy: superAdminUser._id,
    });
  }

  // 5. Create remaining 5 demo accounts idempotently
  const results = [
    {
      role: superAdminUser.role,
      email: superAdminUser.email,
      status: superAdminUser.status,
      action: saAction,
    },
  ];
  let branchAdminUser = null;
  let managerUser = null;
  let teamLeaderUser = null;
  let telecallerUser = null;

  for (const spec of DEMO_ACCOUNTS.slice(1)) {
    let existing = await User.findOne({ email: spec.email.toLowerCase() });
    let action = 'EXISTING';
    if (!existing) {
      const passwordHash = await User.hashPassword(spec.password);
      existing = await User.create({
        employeeId: spec.employeeId,
        fullName: spec.fullName,
        email: spec.email.toLowerCase(),
        passwordHash,
        phone: spec.phone,
        role: spec.role,
        organizationId: demoOrg._id,
        branchId: spec.role === ROLES.SUPER_ADMIN ? null : demoBranch._id,
        teamId: spec.needsTeam ? demoTeam._id : null,
        designation: spec.designation,
        extensionNumber: spec.extensionNumber || null,
        canMakeCalls: spec.canMakeCalls,
        isAvailableForLeads: spec.isAvailableForLeads,
        isDemoAccount: true,
        emailVerified: true,
        invitationStatus: 'ACCEPTED',
        invitationAcceptedAt: new Date(),
        status: ACCOUNT_STATUS.ACTIVE,
        createdBy: superAdminUser?._id || null,
      });
      action = 'CREATED';
    }

    if (spec.role === ROLES.SUPER_ADMIN) superAdminUser = existing;
    if (spec.role === ROLES.BRANCH_ADMIN) branchAdminUser = existing;
    if (spec.role === ROLES.BRANCH_MANAGER) managerUser = existing;
    if (spec.role === ROLES.TEAM_LEADER) teamLeaderUser = existing;
    if (spec.role === ROLES.TELECALLER) telecallerUser = existing;

    results.push({
      role: spec.role,
      email: existing.email,
      status: existing.status,
      action,
    });
  }

  // Link branch & team references coherently if unset
  if (branchAdminUser && !demoBranch.adminId) {
    demoBranch.adminId = branchAdminUser._id;
  }
  if (managerUser && !demoBranch.managerId) {
    demoBranch.managerId = managerUser._id;
  }
  await demoBranch.save();

  if (teamLeaderUser && !demoTeam.teamLeaderId) {
    demoTeam.teamLeaderId = teamLeaderUser._id;
    await demoTeam.save();
  }

  // 5. Ensure Demo Customer & Demo Lead assigned to Telecaller
  let demoCustomer = await Customer.findOne({
    organizationId: demoOrg._id,
    customerCode: 'CUS-DEMO-01',
  });
  if (!demoCustomer && telecallerUser) {
    demoCustomer = await Customer.create({
      customerCode: 'CUS-DEMO-01',
      organizationId: demoOrg._id,
      branchId: demoBranch._id,
      assignedTo: telecallerUser._id,
      name: 'Ananya Verma (Demo Prospect)',
      primaryPhone: '+919845099001',
      normalizedPhone: normalizePhone('+919845099001'),
      email: 'ananya.verma@prospect.demo',
      company: 'Verma FinTech Solutions',
      customerType: CUSTOMER_TYPE.BUSINESS,
      source: CUSTOMER_SOURCE.WEBSITE,
      status: CUSTOMER_STATUS.ACTIVE,
      createdBy: teamLeaderUser?._id || telecallerUser._id,
    });
  }

  let demoLead = await Lead.findOne({
    organizationId: demoOrg._id,
    leadCode: 'LD-DEMO-01',
  });
  if (!demoLead && demoCustomer && telecallerUser) {
    demoLead = await Lead.create({
      leadCode: 'LD-DEMO-01',
      organizationId: demoOrg._id,
      branchId: demoBranch._id,
      teamId: demoTeam._id,
      customerId: demoCustomer._id,
      assignedTo: telecallerUser._id,
      title: 'Enterprise Cloud Telephony Demo Suite',
      description: 'Demo lead assigned to telecaller.demo@intellicall.local for calling workspace evaluation.',
      source: LEAD_SOURCE.WEBSITE,
      priority: LEAD_PRIORITY.HIGH,
      status: LEAD_STATUS.NEW,
      estimatedValue: 120000,
      createdBy: teamLeaderUser?._id || telecallerUser._id,
    });
  }

  console.log(
    JSON.stringify(
      {
        organization: { id: demoOrg._id, code: demoOrg.code },
        branch: { id: demoBranch._id, code: demoBranch.code },
        team: { id: demoTeam._id, code: demoTeam.code },
        accounts: results,
        demoLeadAssignedToTelecaller: demoLead
          ? { id: demoLead._id, leadCode: demoLead.leadCode, assignedTo: demoLead.assignedTo }
          : null,
      },
      null,
      2
    )
  );

  await disconnectDB();
};

runDemoSeed().catch((err) => {
  console.error('[DEMO_SEED_ERROR]', err.message);
  process.exit(1);
});
