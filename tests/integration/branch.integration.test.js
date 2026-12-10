import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';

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
const { BRANCH_STATUS } = await import('../../src/constants/branch.js');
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

describe('Integration: Phase 4 Branch Management', () => {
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

  it('creates branches, enforces maxBranches limit & unique code per org, and assigns branch manager', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Super Admin',
      email: 'admin@branchtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });

    const org = await Organization.create({
      name: 'Branch Org',
      code: 'BRORG',
      contactEmail: 'ops@branchtest.ai',
      contactPhone: '+919876543210',
      limits: { maxBranches: 2 },
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const manager = await User.create({
      fullName: 'Branch Manager One',
      email: 'mgr1@branchtest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
    });

    const telecaller = await User.create({
      fullName: 'Telecaller One',
      email: 'tc@branchtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
    });

    const adminToken = authService.signAccessToken(admin);

    // Create first branch
    const b1 = await request('/branches', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Bengaluru Hub',
        code: 'BLR_01',
        phone: '+918011112222',
        address: { city: 'Bengaluru', country: 'India' },
        managerId: manager._id.toString(),
      },
    });
    assert.equal(b1.status, 201);
    assert.equal(b1.body.data.branch.managerId.email, 'mgr1@branchtest.ai');

    const updatedManager = await User.findById(manager._id);
    assert.equal(String(updatedManager.branchId), b1.body.data.branch._id);

    // Duplicate code in same org rejected
    const dup = await request('/branches', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Dup Hub', code: 'BLR_01', phone: '+918011112223' },
    });
    assert.equal(dup.status, 409);

    // Assigning non-BRANCH_MANAGER rejected
    const b2 = await request('/branches', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Delhi Hub', code: 'DEL_01', phone: '+911122223333' },
    });
    assert.equal(b2.status, 201);

    const invalidMgr = await request(
      `/branches/${b2.body.data.branch._id}/manager`,
      {
        method: 'PATCH',
        token: adminToken,
        body: { managerId: telecaller._id.toString() },
      }
    );
    assert.equal(invalidMgr.status, 400);

    // Exceeding maxBranches limit (2) rejected
    const b3 = await request('/branches', {
      method: 'POST',
      token: adminToken,
      body: { name: 'Pune Hub', code: 'PUN_01', phone: '+912033334444' },
    });
    assert.equal(b3.status, 409);
  });

  it('prevents cross-organization manager assignment and cross-organization branch access', async () => {
    const hash = await User.hashPassword('Password123');
    const adminA = await User.create({
      fullName: 'Admin A',
      email: 'admina@branchtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const adminB = await User.create({
      fullName: 'Admin B',
      email: 'adminb@branchtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });

    const orgA = await Organization.create({
      name: 'Org A',
      code: 'ORGA',
      contactEmail: 'a@test.ai',
      contactPhone: '+919000000001',
      createdBy: adminA._id,
    });
    const orgB = await Organization.create({
      name: 'Org B',
      code: 'ORGB',
      contactEmail: 'b@test.ai',
      contactPhone: '+919000000002',
      createdBy: adminB._id,
    });

    adminA.organizationId = orgA._id;
    adminB.organizationId = orgB._id;
    await Promise.all([adminA.save(), adminB.save()]);

    const managerB = await User.create({
      fullName: 'Manager B',
      email: 'mgrb@branchtest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: orgB._id,
    });

    const branchB = await Branch.create({
      organizationId: orgB._id,
      name: 'Org B Branch',
      code: 'ORGB_1',
      phone: '+919000000010',
      createdBy: adminB._id,
    });

    const tokenA = authService.signAccessToken(adminA);

    // Cannot create branch with manager from Org B
    const crossMgr = await request('/branches', {
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Org A Branch',
        code: 'ORGA_1',
        phone: '+919000000020',
        managerId: managerB._id.toString(),
      },
    });
    assert.equal(crossMgr.status, 403);

    // Cannot view Org B's branch
    const crossGet = await request(`/branches/${branchB._id}`, {
      token: tokenA,
    });
    assert.equal(crossGet.status, 403);
  });

  it('enforces branch isolation for BRANCH_MANAGER, computes overview, and blocks deleting branch with users', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Admin',
      email: 'adminiso@branchtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'Isolation Org',
      code: 'ISOORG',
      contactEmail: 'iso@test.ai',
      contactPhone: '+919000000003',
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const branch1 = await Branch.create({
      organizationId: org._id,
      name: 'Branch One',
      code: 'BR_1',
      phone: '+919000000011',
      createdBy: admin._id,
    });
    const branch2 = await Branch.create({
      organizationId: org._id,
      name: 'Branch Two',
      code: 'BR_2',
      phone: '+919000000012',
      createdBy: admin._id,
    });

    const manager1 = await User.create({
      fullName: 'Mgr 1',
      email: 'mgr1iso@branchtest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
      branchId: branch1._id,
    });

    const mgr1Token = authService.signAccessToken(manager1);
    const adminToken = authService.signAccessToken(admin);

    // Manager 1 sees only Branch 1 in list
    const mgrList = await request('/branches', { token: mgr1Token });
    assert.equal(mgrList.status, 200);
    assert.equal(mgrList.body.data.branches.length, 1);
    assert.equal(mgrList.body.data.branches[0]._id, branch1._id.toString());

    // Manager 1 can update settings & view overview for Branch 1
    const ownSettings = await request(`/branches/${branch1._id}/settings`, {
      method: 'PATCH',
      token: mgr1Token,
      body: { workingHours: { start: '10:00', end: '19:00' } },
    });
    assert.equal(ownSettings.status, 200);

    const overview = await request(`/branches/${branch1._id}/overview`, {
      token: mgr1Token,
    });
    assert.equal(overview.status, 200);
    assert.equal(overview.body.data.counts.totalEmployees, 1);

    // Manager 1 blocked from accessing Branch 2 or changing branch status
    assert.equal(
      (await request(`/branches/${branch2._id}`, { token: mgr1Token })).status,
      403
    );
    assert.equal(
      (
        await request(`/branches/${branch1._id}/status`, {
          method: 'PATCH',
          token: mgr1Token,
          body: { status: BRANCH_STATUS.INACTIVE },
        })
      ).status,
      403
    );

    // Super Admin cannot delete Branch 1 (has manager1), can delete empty Branch 2
    assert.equal(
      (
        await request(`/branches/${branch1._id}`, {
          method: 'DELETE',
          token: adminToken,
        })
      ).status,
      409
    );
    assert.equal(
      (
        await request(`/branches/${branch2._id}`, {
          method: 'DELETE',
          token: adminToken,
        })
      ).status,
      200
    );
  });
});
