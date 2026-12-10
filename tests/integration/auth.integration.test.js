import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

// Force isolated test database and test mode before loading config/app
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'intelliCallDB_test';

const { env, validateEnv } = await import('../../src/config/env.js');
const {
  connectTestDB,
  assertActiveTestDatabase,
  disconnectTestDB,
} = await import('../helpers/testDbGuard.js');
const { default: app } = await import('../../src/app.js');
const { User } = await import('../../src/models/User.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { ACCOUNT_STATUS } = await import('../../src/constants/accountStatus.js');
const {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  enforceBranchScope,
} = await import('../../src/middlewares/auth.middleware.js');
const authService = await import('../../src/services/auth.service.js');

let server;
let baseUrl;

const request = async (path, { method = 'GET', body, token, headers = {} } = {}) => {
  const reqHeaders = { ...headers };
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json();
  return { status: response.status, body: payload };
};

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Phase 2: Authentication and Authorization', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    await User.deleteMany({});

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    assertActiveTestDatabase();
    await User.deleteMany({});
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectTestDB();
  });

  describe('Super Admin Bootstrap', () => {
    it('rejects bootstrap with invalid bootstrap key', async () => {
      const res = await request('/auth/bootstrap-super-admin', {
        method: 'POST',
        headers: { 'x-bootstrap-key': 'wrong-key' },
        body: {
          fullName: 'Root Admin',
          email: 'admin@intellicall.ai',
          password: 'Password123',
        },
      });

      assert.equal(res.status, 403);
      assert.equal(res.body.success, false);
    });

    it('bootstraps the first SUPER_ADMIN once and blocks subsequent attempts', async () => {
      const first = await request('/auth/bootstrap-super-admin', {
        method: 'POST',
        headers: { 'x-bootstrap-key': env.bootstrapAdminKey },
        body: {
          fullName: 'Root Admin',
          email: 'admin@intellicall.ai',
          password: 'Password123',
        },
      });

      assert.equal(first.status, 201);
      assert.equal(first.body.data.user.role, ROLES.SUPER_ADMIN);
      assert.equal(first.body.data.user.passwordHash, undefined);
      assert.ok(first.body.data.accessToken);

      const second = await request('/auth/bootstrap-super-admin', {
        method: 'POST',
        headers: { 'x-bootstrap-key': env.bootstrapAdminKey },
        body: {
          fullName: 'Second Admin',
          email: 'admin2@intellicall.ai',
          password: 'Password123',
        },
      });

      assert.equal(second.status, 409);
      assert.equal(second.body.success, false);
    });
  });

  describe('Public Registration & Validation', () => {
    it('registers a non-privileged user without exposing passwordHash', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Priya Sharma',
          email: 'priya@intellicall.ai',
          password: 'Password123',
          role: ROLES.TELECALLER,
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.user.role, ROLES.TELECALLER);
      assert.equal(res.body.data.user.passwordHash, undefined);
      assert.equal(res.body.data.user.resetPasswordTokenHash, undefined);

      const stored = await User.findOne({ email: 'priya@intellicall.ai' }).select(
        '+passwordHash'
      );
      assert.ok(stored.passwordHash);
      assert.notEqual(stored.passwordHash, 'Password123');
    });

    it('blocks privileged role assignment during public registration', async () => {
      for (const role of [
        ROLES.SUPER_ADMIN,
        ROLES.BRANCH_MANAGER,
        ROLES.TEAM_LEADER,
      ]) {
        const res = await request('/auth/register', {
          method: 'POST',
          body: {
            fullName: 'Malicious User',
            email: `attacker_${role.toLowerCase()}@intellicall.ai`,
            password: 'Password123',
            role,
          },
        });

        assert.equal(res.status, 403);
        assert.equal(res.body.success, false);
      }
    });

    it('blocks self-assignment of organizationId or branchId on public registration', async () => {
      const fakeOrgId = new mongoose.Types.ObjectId().toString();
      const res = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Org Spoofer',
          email: 'spoofer@intellicall.ai',
          password: 'Password123',
          organizationId: fakeOrgId,
        },
      });

      assert.equal(res.status, 403);
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'User One',
          email: 'dup@intellicall.ai',
          password: 'Password123',
        },
      });

      const dup = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'User Two',
          email: 'dup@intellicall.ai',
          password: 'Password123',
        },
      });

      assert.equal(dup.status, 409);
    });

    it('rejects invalid input with 400 Bad Request', async () => {
      const res = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'A',
          email: 'not-an-email',
          password: 'weak',
        },
      });

      assert.equal(res.status, 400);
      assert.ok(Array.isArray(res.body.errors));
      assert.ok(res.body.errors.length >= 2);
    });
  });

  describe('Login, Session Revocation & Password Flows', () => {
    it('logs in with valid credentials, updates lastLoginAt, and rejects invalid credentials', async () => {
      await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Arjun Verma',
          email: 'arjun@intellicall.ai',
          password: 'Password123',
        },
      });

      const badPass = await request('/auth/login', {
        method: 'POST',
        body: { email: 'arjun@intellicall.ai', password: 'WrongPassword1' },
      });
      assert.equal(badPass.status, 401);

      const badEmail = await request('/auth/login', {
        method: 'POST',
        body: { email: 'nobody@intellicall.ai', password: 'Password123' },
      });
      assert.equal(badEmail.status, 401);

      const ok = await request('/auth/login', {
        method: 'POST',
        body: { email: 'arjun@intellicall.ai', password: 'Password123' },
      });
      assert.equal(ok.status, 200);
      assert.ok(ok.body.data.accessToken);
      assert.ok(ok.body.data.user.lastLoginAt);
      assert.equal(ok.body.data.user.passwordHash, undefined);
    });

    it('rejects missing, malformed, and expired JWT tokens', async () => {
      const reg = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Token Tester',
          email: 'token@intellicall.ai',
          password: 'Password123',
        },
      });

      const missing = await request('/auth/me');
      assert.equal(missing.status, 401);

      const malformed = await request('/auth/me', { token: 'not.a.valid.jwt' });
      assert.equal(malformed.status, 401);

      const expiredToken = jwt.sign(
        { sub: reg.body.data.user.id, tokenVersion: 0 },
        env.jwtSecret,
        { expiresIn: -10 }
      );
      const expired = await request('/auth/me', { token: expiredToken });
      assert.equal(expired.status, 401);
      assert.match(expired.body.message, /expired/i);

      const valid = await request('/auth/me', {
        token: reg.body.data.accessToken,
      });
      assert.equal(valid.status, 200);
      assert.equal(valid.body.data.user.email, 'token@intellicall.ai');
    });

    it('revokes active JWT on logout via tokenVersion increment', async () => {
      const reg = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Logout User',
          email: 'logout@intellicall.ai',
          password: 'Password123',
        },
      });
      const token = reg.body.data.accessToken;

      const logoutRes = await request('/auth/logout', {
        method: 'POST',
        token,
      });
      assert.equal(logoutRes.status, 200);

      const meAfterLogout = await request('/auth/me', { token });
      assert.equal(meAfterLogout.status, 401);
    });

    it('changes password, revokes old tokens, and allows login with new password', async () => {
      const reg = await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Pass Changer',
          email: 'changepass@intellicall.ai',
          password: 'Password123',
        },
      });
      const oldToken = reg.body.data.accessToken;

      const badCurrent = await request('/auth/change-password', {
        method: 'PATCH',
        token: oldToken,
        body: {
          currentPassword: 'WrongPassword1',
          newPassword: 'NewPassword456',
        },
      });
      assert.equal(badCurrent.status, 401);

      const changed = await request('/auth/change-password', {
        method: 'PATCH',
        token: oldToken,
        body: {
          currentPassword: 'Password123',
          newPassword: 'NewPassword456',
        },
      });
      assert.equal(changed.status, 200);
      assert.ok(changed.body.data.accessToken);

      const oldTokenCheck = await request('/auth/me', { token: oldToken });
      assert.equal(oldTokenCheck.status, 401);

      const newTokenCheck = await request('/auth/me', {
        token: changed.body.data.accessToken,
      });
      assert.equal(newTokenCheck.status, 200);

      const loginWithNew = await request('/auth/login', {
        method: 'POST',
        body: {
          email: 'changepass@intellicall.ai',
          password: 'NewPassword456',
        },
      });
      assert.equal(loginWithNew.status, 200);
    });

    it('supports forgot-password and reset-password securely without leaking tokens in HTTP', async () => {
      await request('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Reset User',
          email: 'reset@intellicall.ai',
          password: 'Password123',
        },
      });

      const forgotHttp = await request('/auth/forgot-password', {
        method: 'POST',
        body: { email: 'reset@intellicall.ai' },
      });
      assert.equal(forgotHttp.status, 200);
      assert.equal(forgotHttp.body.data, null);

      let capturedToken;
      await authService.requestPasswordReset({
        email: 'reset@intellicall.ai',
        onTokenGenerated: ({ rawToken }) => {
          capturedToken = rawToken;
        },
      });
      assert.ok(capturedToken);

      const invalidReset = await request('/auth/reset-password', {
        method: 'POST',
        body: { token: 'invalid-token-value', newPassword: 'ResetPassword99' },
      });
      assert.equal(invalidReset.status, 400);

      const validReset = await request('/auth/reset-password', {
        method: 'POST',
        body: { token: capturedToken, newPassword: 'ResetPassword99' },
      });
      assert.equal(validReset.status, 200);

      const loginNew = await request('/auth/login', {
        method: 'POST',
        body: { email: 'reset@intellicall.ai', password: 'ResetPassword99' },
      });
      assert.equal(loginNew.status, 200);
    });
  });

  describe('Account Status, RBAC, Organization & Branch Isolation', () => {
    it('blocks inactive accounts from logging in or using existing tokens', async () => {
      const orgId = new mongoose.Types.ObjectId();
      const adminHash = await User.hashPassword('Password123');
      const userHash = await User.hashPassword('Password123');

      const admin = await User.create({
        fullName: 'Org Admin',
        email: 'orgadmin@intellicall.ai',
        passwordHash: adminHash,
        role: ROLES.SUPER_ADMIN,
        organizationId: orgId,
      });

      const employee = await User.create({
        fullName: 'Inactive Emp',
        email: 'inactive@intellicall.ai',
        passwordHash: userHash,
        role: ROLES.TELECALLER,
        organizationId: orgId,
      });

      const adminToken = authService.signAccessToken(admin);
      const empToken = authService.signAccessToken(employee);

      // Telecaller cannot change status
      const forbiddenRes = await request(`/auth/users/${employee._id}/status`, {
        method: 'PATCH',
        token: empToken,
        body: { status: ACCOUNT_STATUS.INACTIVE },
      });
      assert.equal(forbiddenRes.status, 403);

      // Admin deactivates employee
      const deactivateRes = await request(`/auth/users/${employee._id}/status`, {
        method: 'PATCH',
        token: adminToken,
        body: { status: ACCOUNT_STATUS.INACTIVE },
      });
      assert.equal(deactivateRes.status, 200);
      assert.equal(deactivateRes.body.data.user.status, ACCOUNT_STATUS.INACTIVE);

      // Existing token is rejected
      const meRejected = await request('/auth/me', { token: empToken });
      assert.equal(meRejected.status, 403);

      // Login is rejected
      const loginRejected = await request('/auth/login', {
        method: 'POST',
        body: { email: 'inactive@intellicall.ai', password: 'Password123' },
      });
      assert.equal(loginRejected.status, 403);
    });

    it('enforces organization and branch isolation on account status management', async () => {
      const orgA = new mongoose.Types.ObjectId();
      const orgB = new mongoose.Types.ObjectId();
      const branchA1 = new mongoose.Types.ObjectId();
      const branchA2 = new mongoose.Types.ObjectId();
      const hash = await User.hashPassword('Password123');

      const managerA1 = await User.create({
        fullName: 'Manager A1',
        email: 'managera1@intellicall.ai',
        passwordHash: hash,
        role: ROLES.BRANCH_MANAGER,
        organizationId: orgA,
        branchId: branchA1,
      });

      const callerA1 = await User.create({
        fullName: 'Caller A1',
        email: 'callera1@intellicall.ai',
        passwordHash: hash,
        role: ROLES.TELECALLER,
        organizationId: orgA,
        branchId: branchA1,
      });

      const callerA2 = await User.create({
        fullName: 'Caller A2',
        email: 'callera2@intellicall.ai',
        passwordHash: hash,
        role: ROLES.TELECALLER,
        organizationId: orgA,
        branchId: branchA2,
      });

      const callerB1 = await User.create({
        fullName: 'Caller B1',
        email: 'callerb1@intellicall.ai',
        passwordHash: hash,
        role: ROLES.TELECALLER,
        organizationId: orgB,
        branchId: branchA1,
      });

      const managerToken = authService.signAccessToken(managerA1);

      // Cross-branch denied
      const crossBranch = await request(`/auth/users/${callerA2._id}/status`, {
        method: 'PATCH',
        token: managerToken,
        body: { status: ACCOUNT_STATUS.SUSPENDED },
      });
      assert.equal(crossBranch.status, 403);

      // Cross-organization denied
      const crossOrg = await request(`/auth/users/${callerB1._id}/status`, {
        method: 'PATCH',
        token: managerToken,
        body: { status: ACCOUNT_STATUS.SUSPENDED },
      });
      assert.equal(crossOrg.status, 403);

      // Same org + same branch allowed
      const sameBranch = await request(`/auth/users/${callerA1._id}/status`, {
        method: 'PATCH',
        token: managerToken,
        body: { status: ACCOUNT_STATUS.INACTIVE },
      });
      assert.equal(sameBranch.status, 200);
    });

    it('enforces RBAC, organization scope, and branch scope middlewares', async () => {
      const orgA = new mongoose.Types.ObjectId();
      const orgB = new mongoose.Types.ObjectId();
      const branch1 = new mongoose.Types.ObjectId();
      const branch2 = new mongoose.Types.ObjectId();

      const adminUser = {
        _id: new mongoose.Types.ObjectId(),
        role: ROLES.SUPER_ADMIN,
        organizationId: orgA,
        branchId: null,
      };
      const branchUser = {
        _id: new mongoose.Types.ObjectId(),
        role: ROLES.TELECALLER,
        organizationId: orgA,
        branchId: branch1,
      };

      const roleErr = await runMiddleware(authorizeRoles(ROLES.SUPER_ADMIN), {
        user: branchUser,
      });
      assert.equal(roleErr.statusCode, 403);

      const orgErr = await runMiddleware(enforceOrganizationScope(), {
        user: branchUser,
        params: { organizationId: orgB.toString() },
      });
      assert.equal(orgErr.statusCode, 403);

      const branchErr = await runMiddleware(enforceBranchScope(), {
        user: branchUser,
        params: { branchId: branch2.toString() },
      });
      assert.equal(branchErr.statusCode, 403);

      const adminBranchOk = await runMiddleware(enforceBranchScope(), {
        user: adminUser,
        params: { branchId: branch2.toString() },
      });
      assert.equal(adminBranchOk, null);

      const unauthErr = await runMiddleware(authenticate, { headers: {} });
      assert.equal(unauthErr.statusCode, 401);
    });
  });
});
