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
const { Team } = await import('../../src/models/Team.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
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

describe('Integration: Phase 6 Team Management', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Branch.deleteMany({}),
      Team.deleteMany({}),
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
      Team.deleteMany({}),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectTestDB();
  });

  it('creates teams, assigns team leader & members, enforces capacity and cross-branch guards, and computes analytics', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'admin@teamtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'Team Org',
      code: 'TEAMORG',
      contactEmail: 'ops@teamtest.ai',
      contactPhone: '+919876543210',
      limits: { maxTeams: 3 },
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const b1 = await Branch.create({
      organizationId: org._id,
      name: 'Branch 1',
      code: 'B1',
      phone: '+918011110001',
      createdBy: admin._id,
    });
    const b2 = await Branch.create({
      organizationId: org._id,
      name: 'Branch 2',
      code: 'B2',
      phone: '+918011110002',
      createdBy: admin._id,
    });

    const mgr1 = await User.create({
      fullName: 'Manager 1',
      email: 'mgr1@teamtest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const leader1 = await User.create({
      fullName: 'Leader 1',
      email: 'leader1@teamtest.ai',
      passwordHash: hash,
      role: ROLES.TEAM_LEADER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const tc1 = await User.create({
      fullName: 'Caller 1',
      email: 'tc1@teamtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const tcOtherBranch = await User.create({
      fullName: 'Caller B2',
      email: 'tcb2@teamtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: b2._id,
    });

    const mgrToken = authService.signAccessToken(mgr1);
    const adminToken = authService.signAccessToken(admin);

    // Branch Manager creates team in Branch 1 with capacity 2
    const t1Res = await request('/teams', {
      method: 'POST',
      token: mgrToken,
      body: {
        name: 'Outbound Titans',
        code: 'TITANS',
        teamLeaderId: leader1._id.toString(),
        capacity: { maxMembers: 2 },
      },
    });
    assert.equal(t1Res.status, 201);
    const teamId = t1Res.body.data.team._id;

    // Leader's teamId is linked
    const updatedLeader = await User.findById(leader1._id);
    assert.equal(String(updatedLeader.teamId), teamId);

    // Adding cross-branch employee fails
    const crossAdd = await request(`/teams/${teamId}/members`, {
      method: 'POST',
      token: mgrToken,
      body: { employeeId: tcOtherBranch._id.toString() },
    });
    assert.equal(crossAdd.status, 400);

    // Adding same-branch telecaller succeeds (member count now 2 = maxMembers)
    const addOk = await request(`/teams/${teamId}/members`, {
      method: 'POST',
      token: mgrToken,
      body: { employeeId: tc1._id.toString() },
    });
    assert.equal(addOk.status, 200);

    // Exceeding capacity fails
    const tcExtra = await User.create({
      fullName: 'Caller Extra',
      email: 'tcextra@teamtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: b1._id,
    });
    const capErr = await request(`/teams/${teamId}/members`, {
      method: 'POST',
      token: mgrToken,
      body: { employeeId: tcExtra._id.toString() },
    });
    assert.equal(capErr.status, 409);

    // Analytics reflects 2 members
    const analytics = await request(`/teams/${teamId}/analytics`, {
      token: adminToken,
    });
    assert.equal(analytics.status, 200);
    assert.equal(analytics.body.data.workload.totalMembers, 2);

    // Deleting non-empty team fails
    assert.equal(
      (await request(`/teams/${teamId}`, { method: 'DELETE', token: mgrToken }))
        .status,
      409
    );

    // Removing leader directly fails without unassigning leader first
    assert.equal(
      (
        await request(`/teams/${teamId}/members/${leader1._id}`, {
          method: 'DELETE',
          token: mgrToken,
        })
      ).status,
      409
    );

    // Removing tc1 succeeds
    const remOk = await request(`/teams/${teamId}/members/${tc1._id}`, {
      method: 'DELETE',
      token: mgrToken,
    });
    assert.equal(remOk.status, 200);
    assert.equal(remOk.body.data.member.teamId, null);
  });
});
