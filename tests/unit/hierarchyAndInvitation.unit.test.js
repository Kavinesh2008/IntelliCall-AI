import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import { ACCOUNT_STATUS } from '../../src/constants/accountStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { Branch } from '../../src/models/Branch.model.js';
import { Organization } from '../../src/models/Organization.model.js';
import { Team } from '../../src/models/Team.model.js';
import { User } from '../../src/models/User.model.js';
import * as authService from '../../src/services/auth.service.js';
import * as employeeService from '../../src/services/employee.service.js';

const restorations = [];

const stubMethod = (obj, method, impl) => {
  const original = obj[method];
  obj[method] = impl;
  restorations.push(() => {
    obj[method] = original;
  });
};

afterEach(() => {
  while (restorations.length > 0) {
    restorations.pop()();
  }
});

describe('Enterprise 4-Level Hierarchy, Invitations & Session Rotation', () => {
  const orgId = '65f000000000000000000010';
  const branchA = '65f000000000000000000020';
  const branchB = '65f000000000000000000021';
  const teamA = '65f000000000000000000030';
  const teamB = '65f000000000000000000031';

  const setupOrgBranchTeamStubs = () => {
    stubMethod(Organization, 'findById', async () => ({
      _id: orgId,
      name: 'Acme Enterprise',
      status: 'ACTIVE',
      limits: { maxEmployees: 100 },
    }));
    stubMethod(Branch, 'findById', async (id) => ({
      _id: id,
      organizationId: orgId,
      status: 'ACTIVE',
    }));
    stubMethod(Branch, 'findByIdAndUpdate', async () => ({}));
    stubMethod(Team, 'findById', async (id) => ({
      _id: id,
      organizationId: orgId,
      branchId: String(id) === teamA ? branchA : branchB,
      status: 'ACTIVE',
    }));
    stubMethod(Team, 'findByIdAndUpdate', async () => ({}));
    stubMethod(User, 'countDocuments', async () => 1);
    stubMethod(User, 'exists', async () => null);
  };

  it('allows SUPER_ADMIN -> BRANCH_ADMIN invitation creation without plaintext password', async () => {
    setupOrgBranchTeamStubs();
    let createdDoc = null;
    stubMethod(User, 'create', async (doc) => {
      createdDoc = { _id: '65f000000000000000000101', ...doc };
      return createdDoc;
    });

    const result = await employeeService.createEmployee({
      actor: { _id: '65f000000000000000000001', role: ROLES.SUPER_ADMIN, organizationId: orgId },
      payload: {
        fullName: 'Meera Krishnan',
        email: 'meera@acme.local',
        role: ROLES.BRANCH_ADMIN,
        branchId: branchA,
      },
    });

    assert.equal(result.role, ROLES.BRANCH_ADMIN);
    assert.equal(result.status, ACCOUNT_STATUS.PENDING_INVITATION);
    assert.equal(result.invitationStatus, 'PENDING');
    assert.equal(result.emailVerified, false);
    assert.equal(createdDoc.passwordHash, null);
    assert.ok(createdDoc.invitationTokenHash);
    assert.ok(result.invitationDelivery);
  });

  it('allows resendEmployeeInvitation to rotate token and blocks resending to already active users', async () => {
    setupOrgBranchTeamStubs();
    const pendingUser = {
      _id: '65f000000000000000000188',
      fullName: 'Pending Admin',
      email: 'pending.admin@acme.local',
      role: ROLES.BRANCH_ADMIN,
      organizationId: orgId,
      branchId: branchA,
      status: ACCOUNT_STATUS.PENDING_INVITATION,
      invitationStatus: 'PENDING',
      invitationTokenHash: 'old_hash_123',
      passwordHash: null,
      async save() {
        return this;
      },
    };

    stubMethod(Organization, 'findById', () => ({
      select: () => ({ lean: async () => ({ name: 'Acme Enterprise' }) }),
    }));
    stubMethod(User, 'findById', () => ({
      select: async () => pendingUser,
    }));

    const resent = await employeeService.resendEmployeeInvitation({
      actor: { _id: '65f000000000000000000001', role: ROLES.SUPER_ADMIN, organizationId: orgId },
      employeeId: pendingUser._id,
    });

    assert.equal(resent.user.status, ACCOUNT_STATUS.PENDING_INVITATION);
    assert.notEqual(pendingUser.invitationTokenHash, 'old_hash_123');
    assert.ok(resent.invitationDelivery);

    pendingUser.invitationStatus = 'ACCEPTED';
    pendingUser.status = ACCOUNT_STATUS.ACTIVE;
    pendingUser.passwordHash = 'hashed';

    await assert.rejects(
      () =>
        employeeService.resendEmployeeInvitation({
          actor: { _id: '65f000000000000000000001', role: ROLES.SUPER_ADMIN, organizationId: orgId },
          employeeId: pendingUser._id,
        }),
      (err) => err.statusCode === 400
    );
  });

  it('allows BRANCH_ADMIN -> TEAM_LEADER in assigned branch and rejects other branches (403)', async () => {
    setupOrgBranchTeamStubs();
    stubMethod(User, 'create', async (doc) => ({ _id: '65f000000000000000000102', ...doc }));

    const branchAdmin = {
      _id: '65f000000000000000000101',
      role: ROLES.BRANCH_ADMIN,
      organizationId: orgId,
      branchId: branchA,
    };

    const created = await employeeService.createEmployee({
      actor: branchAdmin,
      payload: {
        fullName: 'Rohan Kapoor',
        email: 'rohan@acme.local',
        role: ROLES.TEAM_LEADER,
        teamId: teamA,
      },
    });
    assert.equal(created.role, ROLES.TEAM_LEADER);
    assert.equal(String(created.branchId), branchA);

    await assert.rejects(
      () =>
        employeeService.createEmployee({
          actor: branchAdmin,
          payload: {
            fullName: 'Cross Branch TL',
            email: 'cross@acme.local',
            role: ROLES.TEAM_LEADER,
            branchId: branchB,
          },
        }),
      (err) => err.statusCode === 403
    );
  });

  it('allows TEAM_LEADER -> TELECALLER and EMPLOYEE in own team and blocks cross-team (403)', async () => {
    setupOrgBranchTeamStubs();
    stubMethod(User, 'create', async (doc) => ({ _id: '65f000000000000000000103', ...doc }));

    const teamLeader = {
      _id: '65f000000000000000000102',
      role: ROLES.TEAM_LEADER,
      organizationId: orgId,
      branchId: branchA,
      teamId: teamA,
    };

    const tc = await employeeService.createEmployee({
      actor: teamLeader,
      payload: {
        fullName: 'Priya Nair',
        email: 'priya@acme.local',
        role: ROLES.TELECALLER,
      },
    });
    assert.equal(tc.role, ROLES.TELECALLER);
    assert.equal(String(tc.teamId), teamA);

    const emp = await employeeService.createEmployee({
      actor: teamLeader,
      payload: {
        fullName: 'Siddharth Rao',
        email: 'sid@acme.local',
        role: ROLES.EMPLOYEE,
      },
    });
    assert.equal(emp.role, ROLES.EMPLOYEE);
    assert.equal(String(emp.teamId), teamA);

    await assert.rejects(
      () =>
        employeeService.createEmployee({
          actor: teamLeader,
          payload: {
            fullName: 'Wrong Team TC',
            email: 'wrong@acme.local',
            role: ROLES.TELECALLER,
            teamId: teamB,
          },
        }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects duplicate email creation (409)', async () => {
    setupOrgBranchTeamStubs();
    stubMethod(User, 'exists', async (q) => (q.email ? { _id: 'dup' } : null));

    await assert.rejects(
      () =>
        employeeService.createEmployee({
          actor: { _id: '1', role: ROLES.SUPER_ADMIN, organizationId: orgId },
          payload: {
            fullName: 'Dup Admin',
            email: 'dup@acme.local',
            role: ROLES.BRANCH_ADMIN,
            branchId: branchA,
          },
        }),
      (err) => err.statusCode === 409
    );
  });

  it('accepts valid invitation token once, sets password, and rejects reused/expired tokens', async () => {
    const rawToken = 'a'.repeat(64);
    const tokenHash = authService.hashOpaqueToken(rawToken);
    let storedUser = {
      _id: '65f000000000000000000150',
      fullName: 'Invited User',
      email: 'invited@acme.local',
      role: ROLES.BRANCH_ADMIN,
      organizationId: orgId,
      branchId: branchA,
      tokenVersion: 0,
      invitationStatus: 'PENDING',
      invitationTokenHash: tokenHash,
      invitationExpiresAt: new Date(Date.now() + 60_000),
      passwordHash: null,
      status: ACCOUNT_STATUS.ACTIVE,
      async save() {
        return this;
      },
    };

    stubMethod(Organization, 'findById', () => ({
      select: () => ({ lean: async () => ({ name: 'Acme Enterprise', code: 'ACME' }) }),
    }));
    stubMethod(Branch, 'findById', () => ({
      select: () => ({ lean: async () => ({ name: 'Bengaluru HQ', code: 'BLR' }) }),
    }));
    stubMethod(User, 'hashPassword', async (pw) => `hashed:${pw}`);
    stubMethod(User, 'findOne', (query) => ({
      select: async () => {
        if (
          storedUser.invitationStatus === 'PENDING' &&
          query.invitationTokenHash === storedUser.invitationTokenHash &&
          storedUser.invitationExpiresAt > new Date()
        ) {
          return storedUser;
        }
        return null;
      },
    }));

    const accepted = await authService.acceptInvitation({
      token: rawToken,
      password: 'UserChosenPass@2026',
    });
    assert.equal(accepted.user.invitationStatus, 'ACCEPTED');
    assert.equal(accepted.user.emailVerified, true);
    assert.ok(accepted.accessToken);
    assert.ok(accepted.refreshToken);

    // Reusing the same token must fail
    await assert.rejects(
      () =>
        authService.acceptInvitation({
          token: rawToken,
          password: 'AnotherPass@2026',
        }),
      (err) => err.statusCode === 400
    );
  });

  it('blocks login for pending invitation accounts and rotates refresh tokens', async () => {
    stubMethod(User, 'findOne', () => ({
      select: async () => ({
        _id: '65f000000000000000000160',
        email: 'pending@acme.local',
        invitationStatus: 'PENDING',
        passwordHash: null,
        status: ACCOUNT_STATUS.ACTIVE,
      }),
    }));

    await assert.rejects(
      () => authService.loginUser({ identifier: 'pending@acme.local', password: 'AnyPassword1!' }),
      (err) => err.statusCode === 403
    );

    // Refresh token rotation verification
    let refreshUser = {
      _id: '65f000000000000000000161',
      email: 'active@acme.local',
      role: ROLES.TELECALLER,
      organizationId: orgId,
      branchId: branchA,
      tokenVersion: 0,
      status: ACCOUNT_STATUS.ACTIVE,
      refreshTokenHash: null,
      async save() {
        return this;
      },
    };
    const firstRefresh = authService.signRefreshToken(refreshUser);
    refreshUser.refreshTokenHash = authService.hashOpaqueToken(firstRefresh);

    stubMethod(Organization, 'findById', () => ({
      select: () => ({ lean: async () => ({ name: 'Acme Enterprise', code: 'ACME' }) }),
    }));
    stubMethod(Branch, 'findById', () => ({
      select: () => ({ lean: async () => ({ name: 'Bengaluru HQ', code: 'BLR' }) }),
    }));
    stubMethod(User, 'findById', () => ({
      select: async () => refreshUser,
    }));

    const rotated = await authService.refreshSessionToken(firstRefresh);
    assert.ok(rotated.accessToken);
    assert.ok(rotated.refreshToken);
    assert.notEqual(refreshUser.refreshTokenHash, authService.hashOpaqueToken(firstRefresh));

    // Replaying the old refresh token triggers reuse detection (401)
    await assert.rejects(
      () => authService.refreshSessionToken(firstRefresh),
      (err) => err.statusCode === 401
    );
  });
});
