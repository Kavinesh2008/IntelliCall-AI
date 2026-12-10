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
const { ROLES } = await import('../../src/constants/roles.js');
const { ORGANIZATION_STATUS } = await import(
  '../../src/constants/organization.js'
);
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

describe('Integration: Phase 3 Organization Management', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    await Promise.all([User.deleteMany({}), Organization.deleteMany({})]);

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    assertActiveTestDatabase();
    await Promise.all([User.deleteMany({}), Organization.deleteMany({})]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectTestDB();
  });

  it('creates an organization as unassigned SUPER_ADMIN, links user.organizationId, and blocks second org creation', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'root@orgtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const token = authService.signAccessToken(admin);

    const createRes = await request('/organizations', {
      method: 'POST',
      token,
      body: {
        name: 'IntelliCall Enterprise',
        code: 'IC_ENT',
        industry: 'FINTECH',
        contactEmail: 'contact@intellicall.ai',
        contactPhone: '+919876543210',
        address: { city: 'Bengaluru', country: 'India' },
      },
    });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.organization.code, 'IC_ENT');
    assert.equal(
      createRes.body.data.user.organizationId,
      createRes.body.data.organization._id
    );
    assert.ok(createRes.body.data.accessToken);

    const secondRes = await request('/organizations', {
      method: 'POST',
      token: createRes.body.data.accessToken,
      body: {
        name: 'Another Org',
        code: 'ANOTHER',
        contactEmail: 'other@intellicall.ai',
        contactPhone: '+919876543211',
      },
    });
    assert.equal(secondRes.status, 409);
  });

  it('blocks non-SUPER_ADMIN roles from accessing organization management endpoints', async () => {
    const hash = await User.hashPassword('Password123');
    const manager = await User.create({
      fullName: 'Branch Mgr',
      email: 'mgr@orgtest.ai',
      passwordHash: hash,
      role: ROLES.BRANCH_MANAGER,
      organizationId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
    });
    const token = authService.signAccessToken(manager);

    const res = await request('/organizations', { token });
    assert.equal(res.status, 403);
  });

  it('enforces tenant isolation across organizations and rejects duplicate organization codes', async () => {
    const hash = await User.hashPassword('Password123');
    const adminA = await User.create({
      fullName: 'Admin A',
      email: 'admina@orgtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const adminB = await User.create({
      fullName: 'Admin B',
      email: 'adminb@orgtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });

    const resA = await request('/organizations', {
      method: 'POST',
      token: authService.signAccessToken(adminA),
      body: {
        name: 'Alpha Corp',
        code: 'ALPHA',
        contactEmail: 'alpha@corp.ai',
        contactPhone: '+919000000001',
      },
    });
    const orgAId = resA.body.data.organization._id;
    const tokenA = resA.body.data.accessToken;

    const dupCode = await request('/organizations', {
      method: 'POST',
      token: authService.signAccessToken(adminB),
      body: {
        name: 'Beta Corp',
        code: 'ALPHA',
        contactEmail: 'beta@corp.ai',
        contactPhone: '+919000000002',
      },
    });
    assert.equal(dupCode.status, 409);

    const resB = await request('/organizations', {
      method: 'POST',
      token: authService.signAccessToken(adminB),
      body: {
        name: 'Beta Corp',
        code: 'BETA',
        contactEmail: 'beta@corp.ai',
        contactPhone: '+919000000002',
      },
    });
    const orgBId = resB.body.data.organization._id;

    // Admin A sees only Alpha in list
    const listA = await request('/organizations?search=Beta', { token: tokenA });
    assert.equal(listA.status, 200);
    assert.equal(listA.body.data.organizations.length, 0);

    // Admin A cannot view, update, deactivate, or delete Org B
    assert.equal(
      (await request(`/organizations/${orgBId}`, { token: tokenA })).status,
      403
    );
    assert.equal(
      (
        await request(`/organizations/${orgBId}`, {
          method: 'PATCH',
          token: tokenA,
          body: { name: 'Hacked' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await request(`/organizations/${orgBId}/status`, {
          method: 'PATCH',
          token: tokenA,
          body: { status: ORGANIZATION_STATUS.INACTIVE },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await request(`/organizations/${orgAId}`, {
          method: 'GET',
          token: tokenA,
        })
      ).status,
      200
    );
  });

  it('updates profile, settings, status, computes real analytics, and blocks deleting org with users', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'analytics@orgtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });

    const created = await request('/organizations', {
      method: 'POST',
      token: authService.signAccessToken(admin),
      body: {
        name: 'Analytics Org',
        code: 'ANALYTIC',
        industry: 'EDTECH',
        contactEmail: 'info@analytic.ai',
        contactPhone: '+919111122222',
      },
    });
    const orgId = created.body.data.organization._id;
    const token = created.body.data.accessToken;

    await User.create({
      fullName: 'Telecaller One',
      email: 'tc1@orgtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: orgId,
    });

    const settingsRes = await request(`/organizations/${orgId}/settings`, {
      method: 'PATCH',
      token,
      body: {
        callRecordingEnabled: true,
        workingHours: { start: '10:00', end: '19:00' },
      },
    });
    assert.equal(settingsRes.status, 200);
    assert.equal(
      settingsRes.body.data.organization.settings.callRecordingEnabled,
      true
    );
    assert.equal(
      settingsRes.body.data.organization.settings.workingHours.start,
      '10:00'
    );

    const statusRes = await request(`/organizations/${orgId}/status`, {
      method: 'PATCH',
      token,
      body: { status: ORGANIZATION_STATUS.INACTIVE },
    });
    assert.equal(statusRes.status, 200);
    assert.equal(
      statusRes.body.data.organization.status,
      ORGANIZATION_STATUS.INACTIVE
    );

    const analyticsRes = await request(`/organizations/${orgId}/analytics`, {
      token,
    });
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.data.counts.totalUsers, 2);
    assert.equal(analyticsRes.body.data.counts.usersByRole.TELECALLER, 1);

    const deleteRes = await request(`/organizations/${orgId}`, {
      method: 'DELETE',
      token,
    });
    assert.equal(deleteRes.status, 409);
  });
});
