import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'intelliCallDB_test';

const { validateEnv } = await import('../../src/config/env.js');
const {
  connectTestDB,
  assertActiveTestDatabase,
  disconnectTestDB,
} = await import('../helpers/testDbGuard.js');
const { default: app } = await import('../../src/app.js');
const { User } = await import('../../src/models/User.model.js');
const { Organization } = await import('../../src/models/Organization.model.js');
const { Branch } = await import('../../src/models/Branch.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { ACCOUNT_STATUS } = await import('../../src/constants/accountStatus.js');
const { WORK_STATUS } = await import('../../src/constants/employee.js');
const authService = await import('../../src/services/auth.service.js');

let server;
let baseUrl;

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  return { status: response.status, body: await response.json() };
};

describe('Integration: Phase 5 Employee Management', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Branch.deleteMany({}),
    ]);

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    assertActiveTestDatabase();
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Branch.deleteMany({}),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectTestDB();
  });

  it('creates employees with role/branch validation, enforces org employee limit, and searches/filters safely', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'admin@emptest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'Emp Org',
      code: 'EMPORG',
      contactEmail: 'ops@emptest.ai',
      contactPhone: '+919876543210',
      limits: { maxEmployees: 3 },
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const branch1 = await Branch.create({
      organizationId: org._id,
      name: 'South Branch',
      code: 'SOUTH',
      phone: '+918011112222',
      createdBy: admin._id,
    });

    const adminToken = authService.signAccessToken(admin);

    const mgrRes = await request('/employees', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeId: 'EMP_MGR1',
        fullName: 'Manager One',
        email: 'mgr1@emptest.ai',
        password: 'Password123',
        role: ROLES.BRANCH_MANAGER,
        branchId: branch1._id.toString(),
      },
    });
    assert.equal(mgrRes.status, 201);
    assert.equal(mgrRes.body.data.employee.passwordHash, undefined);

    // Super Admin cannot directly create operational Telecaller accounts
    const superAdminTcDenied = await request('/employees', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Blocked Direct Telecaller',
        email: 'blocked-tc@emptest.ai',
        password: 'Password123',
        role: ROLES.TELECALLER,
        branchId: branch1._id.toString(),
      },
    });
    assert.equal(superAdminTcDenied.status, 403);

    const mgrToken = authService.signAccessToken({
      _id: mgrRes.body.data.employee._id || mgrRes.body.data.employee.id,
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
      branchId: branch1._id,
      tokenVersion: 0,
    });

    const tcRes = await request('/employees', {
      method: 'POST',
      token: mgrToken,
      body: {
        fullName: 'Telecaller One',
        email: 'tc1@emptest.ai',
        password: 'Password123',
        role: ROLES.TELECALLER,
        branchId: branch1._id.toString(),
        skills: ['saas'],
        languages: ['en', 'ta'],
      },
    });
    assert.equal(tcRes.status, 201);
    assert.match(tcRes.body.data.employee.employeeId, /^EMP-/);

    // Org limit (3: admin + mgr + tc) reached
    const overLimit = await request('/employees', {
      method: 'POST',
      token: mgrToken,
      body: {
        fullName: 'Extra User',
        email: 'extra@emptest.ai',
        password: 'Password123',
        role: ROLES.EMPLOYEE,
      },
    });
    assert.equal(overLimit.status, 409);

    const searchRes = await request('/employees?skill=SAAS&role=TELECALLER', {
      token: adminToken,
    });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.employees.length, 1);
    assert.equal(searchRes.body.data.employees[0].email, 'tc1@emptest.ai');
  });

  it('prevents privilege escalation, cross-branch leaks, and revokes tokens on role change or deactivation', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Admin',
      email: 'admin2@emptest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'Emp Org 2',
      code: 'EMPORG2',
      contactEmail: 'ops2@emptest.ai',
      contactPhone: '+919876543211',
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const b1 = await Branch.create({
      organizationId: org._id,
      name: 'B1',
      code: 'B1',
      phone: '+918011110001',
      createdBy: admin._id,
    });
    const b2 = await Branch.create({
      organizationId: org._id,
      name: 'B2',
      code: 'B2',
      phone: '+918011110002',
      createdBy: admin._id,
    });

    const mgr1 = await User.create({
      fullName: 'Mgr 1',
      email: 'mgrb1@emptest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const tc1 = await User.create({
      fullName: 'TC 1',
      email: 'tcb1@emptest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const tc2 = await User.create({
      fullName: 'TC 2',
      email: 'tcb2@emptest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: b2._id,
    });

    const mgrToken = authService.signAccessToken(mgr1);
    const tc1Token = authService.signAccessToken(tc1);
    const adminToken = authService.signAccessToken(admin);

    // Branch Manager cannot create another BRANCH_MANAGER or assign to B2
    const escalate = await request('/employees', {
      method: 'POST',
      token: mgrToken,
      body: {
        fullName: 'Peer Mgr',
        email: 'peer@emptest.ai',
        password: 'Password123',
        role: ROLES.BRANCH_MANAGER,
        branchId: b1._id.toString(),
      },
    });
    assert.equal(escalate.status, 403);

    const crossBranchGet = await request(`/employees/${tc2._id}`, {
      token: mgrToken,
    });
    assert.equal(crossBranchGet.status, 403);

    // Telecaller can update own work status and view own stats, but cannot list directory
    const ownWorkStatus = await request(`/employees/${tc1._id}/work-status`, {
      method: 'PATCH',
      token: tc1Token,
      body: { workStatus: WORK_STATUS.ON_BREAK, isAvailableForLeads: false },
    });
    assert.equal(ownWorkStatus.status, 200);
    assert.equal(ownWorkStatus.body.data.employee.workStatus, WORK_STATUS.ON_BREAK);

    const statsRes = await request(`/employees/${tc1._id}/stats`, {
      token: tc1Token,
    });
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.stats.totalCalls, 0);

    assert.equal(
      (await request('/employees', { token: tc1Token })).status,
      403
    );

    // Self role change blocked
    assert.equal(
      (
        await request(`/employees/${admin._id}/role`, {
          method: 'PATCH',
          token: adminToken,
          body: { role: ROLES.BRANCH_MANAGER },
        })
      ).status,
      403
    );

    // Role change revokes TC1's existing token
    const roleChange = await request(`/employees/${tc1._id}/role`, {
      method: 'PATCH',
      token: mgrToken,
      body: { role: ROLES.TEAM_LEADER },
    });
    assert.equal(roleChange.status, 200);
    assert.equal((await request('/auth/me', { token: tc1Token })).status, 401);

    // Soft deactivation sets inactive + isAvailableForLeads false
    const deactivate = await request(`/employees/${tc1._id}/status`, {
      method: 'PATCH',
      token: mgrToken,
      body: { status: ACCOUNT_STATUS.INACTIVE },
    });
    assert.equal(deactivate.status, 200);
    assert.equal(deactivate.body.data.employee.status, ACCOUNT_STATUS.INACTIVE);
    assert.equal(deactivate.body.data.employee.isAvailableForLeads, false);
  });
});
