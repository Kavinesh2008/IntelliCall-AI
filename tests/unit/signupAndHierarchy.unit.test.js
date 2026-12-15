import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { ACCOUNT_STATUS } from '../../src/constants/accountStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { Organization } from '../../src/models/Organization.model.js';
import { User } from '../../src/models/User.model.js';
import * as authService from '../../src/services/auth.service.js';
import * as employeeService from '../../src/services/employee.service.js';
import { loginValidator, signupSuperAdminValidator } from '../../src/validators/auth.validator.js';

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
    const restore = restorations.pop();
    restore();
  }
});

describe('Initial Super Admin Sign-Up & Validation', () => {
  it('allows initial Super Admin signup with username when no Super Admin exists and links organization', async () => {
    let savedOrgId = null;
    stubMethod(User, 'exists', async () => null);
    stubMethod(User, 'hashPassword', async (pw) => `hashed:${pw}`);
    stubMethod(User, 'create', async (doc) => ({
      _id: '65f000000000000000000001',
      ...doc,
      tokenVersion: 0,
      async save() {
        savedOrgId = this.organizationId;
        return this;
      },
    }));
    stubMethod(Organization, 'create', async (doc) => ({
      _id: '65f000000000000000000099',
      ...doc,
    }));

    const result = await authService.signupInitialSuperAdmin({
      organizationName: 'Acme Telecom Pvt Ltd',
      fullName: 'Root Owner',
      username: 'root.owner',
      email: 'owner@acme.local',
      phone: '+919876543210',
      password: 'StrongPass@2026!',
    });

    assert.equal(result.user.role, ROLES.SUPER_ADMIN);
    assert.equal(result.user.username, 'root.owner');
    assert.equal(String(savedOrgId), '65f000000000000000000099');
    assert.ok(result.accessToken);
  });

  it('rejects initial Super Admin signup when a Super Admin already exists (409)', async () => {
    stubMethod(User, 'exists', async (query) =>
      query.role === ROLES.SUPER_ADMIN ? { _id: 'existing' } : null
    );

    await assert.rejects(
      () =>
        authService.signupInitialSuperAdmin({
          organizationName: 'Second Org',
          fullName: 'Second Admin',
          username: 'second.admin',
          email: 'second@acme.local',
          phone: '+919876543211',
          password: 'StrongPass@2026!',
        }),
      (err) => err.statusCode === 409
    );
  });

  it('rejects duplicate email and duplicate username during Super Admin signup (409)', async () => {
    stubMethod(User, 'exists', async (query) => {
      if (query.email) return { _id: 'dup-email' };
      return null;
    });

    await assert.rejects(
      () =>
        authService.signupInitialSuperAdmin({
          organizationName: 'Acme',
          fullName: 'Owner',
          username: 'new.owner',
          email: 'taken@acme.local',
          phone: '+919876543211',
          password: 'StrongPass@2026!',
        }),
      (err) => err.statusCode === 409
    );

    stubMethod(User, 'exists', async (query) => {
      if (query.username) return { _id: 'dup-user' };
      return null;
    });

    await assert.rejects(
      () =>
        authService.signupInitialSuperAdmin({
          organizationName: 'Acme',
          fullName: 'Owner',
          username: 'taken.user',
          email: 'free@acme.local',
          phone: '+919876543211',
          password: 'StrongPass@2026!',
        }),
      (err) => err.statusCode === 409
    );
  });

  it('maps simultaneous MongoDB partial-unique-index collision (11000) to 409 Conflict', async () => {
    stubMethod(User, 'exists', async () => null);
    stubMethod(User, 'hashPassword', async (pw) => `hashed:${pw}`);
    stubMethod(User, 'create', async () => {
      const dupErr = new Error('E11000 duplicate key error');
      dupErr.code = 11000;
      throw dupErr;
    });

    await assert.rejects(
      () =>
        authService.signupInitialSuperAdmin({
          organizationName: 'Race Org',
          fullName: 'Race Admin',
          username: 'race.admin',
          email: 'race@acme.local',
          phone: '+919876543212',
          password: 'StrongPass@2026!',
        }),
      (err) => err.statusCode === 409
    );
  });

  it('validates email, username, weak passwords, and rejects non-SUPER_ADMIN roles on signup', async () => {
    const badUsername = signupSuperAdminValidator.body.safeParse({
      organizationName: 'Acme',
      fullName: 'Owner',
      username: 'ab',
      email: 'owner@acme.local',
      phone: '+919876543213',
      password: 'StrongPass@2026!',
      acceptTerms: true,
    });
    assert.equal(badUsername.success, false);

    const weakPw = signupSuperAdminValidator.body.safeParse({
      organizationName: 'Acme',
      fullName: 'Owner',
      username: 'owner.admin',
      email: 'owner@acme.local',
      phone: '+919876543213',
      password: 'Password123',
      acceptTerms: true,
    });
    assert.equal(weakPw.success, false);

    for (const forbiddenRole of [
      ROLES.BRANCH_ADMIN,
      ROLES.BRANCH_MANAGER,
      ROLES.TEAM_LEADER,
      ROLES.TELECALLER,
      ROLES.EMPLOYEE,
    ]) {
      const parsed = signupSuperAdminValidator.body.safeParse({
        organizationName: 'Acme',
        fullName: 'Attacker',
        username: 'attacker.1',
        email: 'attacker@acme.local',
        phone: '+919876543213',
        password: 'StrongPass@2026!',
        acceptTerms: true,
        role: forbiddenRole,
      });
      assert.equal(parsed.success, false);

      await assert.rejects(
        () =>
          authService.signupInitialSuperAdmin({
            organizationName: 'Acme',
            fullName: 'Attacker',
            username: 'attacker.1',
            email: 'attacker@acme.local',
            phone: '+919876543213',
            password: 'StrongPass@2026!',
            role: forbiddenRole,
          }),
        (err) => err.statusCode === 403
      );
    }
  });
});

describe('4-Level Hierarchy Policy & Login Security', () => {
  const orgId = '65f000000000000000000010';
  const branchA = '65f000000000000000000020';

  it('rejects Super Admin creating obsolete roles and restricts creation to BRANCH_ADMIN only', async () => {
    stubMethod(Organization, 'findById', async () => ({
      _id: orgId,
      status: 'ACTIVE',
      limits: { maxEmployees: 100 },
    }));

    const superAdmin = {
      _id: '65f000000000000000000001',
      role: ROLES.SUPER_ADMIN,
      organizationId: orgId,
    };

    for (const disallowedRole of [
      ROLES.SUPER_ADMIN,
      ROLES.BRANCH_MANAGER,
      ROLES.TEAM_LEADER,
      ROLES.TELECALLER,
      ROLES.EMPLOYEE,
    ]) {
      await assert.rejects(
        () =>
          employeeService.createEmployee({
            actor: superAdmin,
            payload: {
              fullName: 'Disallowed Role',
              username: 'disallowed.user',
              email: 'disallowed@acme.local',
              password: 'StrongPass@2026!',
              role: disallowedRole,
              branchId: branchA,
            },
          }),
        (err) => err.statusCode === 403
      );
    }
  });

  it('prevents creating peer/higher roles and blocks TELECALLER/EMPLOYEE/BRANCH_MANAGER from creating accounts', async () => {
    for (const nonCreator of [ROLES.BRANCH_MANAGER, ROLES.TELECALLER, ROLES.EMPLOYEE]) {
      await assert.rejects(
        () =>
          employeeService.createEmployee({
            actor: { _id: '2', role: nonCreator, organizationId: orgId, branchId: branchA },
            payload: {
              fullName: 'Unauthorized',
              email: 'unauth@acme.local',
              password: 'StrongPass@2026!',
              role: ROLES.TELECALLER,
              branchId: branchA,
            },
          }),
        (err) => err.statusCode === 403
      );
    }

    await assert.rejects(
      () =>
        employeeService.createEmployee({
          actor: { _id: '3', role: ROLES.BRANCH_ADMIN, organizationId: orgId, branchId: branchA },
          payload: {
            fullName: 'Peer Branch Admin',
            email: 'peer@acme.local',
            role: ROLES.BRANCH_ADMIN,
            branchId: branchA,
          },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        employeeService.createEmployee({
          actor: { _id: '4', role: ROLES.TEAM_LEADER, organizationId: orgId, branchId: branchA, teamId: '65f000000000000000000030' },
          payload: {
            fullName: 'Peer Team Leader',
            email: 'peertl@acme.local',
            role: ROLES.TEAM_LEADER,
            branchId: branchA,
          },
        }),
      (err) => err.statusCode === 403
    );
  });

  it('supports email or username login and rejects inactive accounts and invalid passwords', async () => {
    const validId = loginValidator.body.safeParse({
      identifier: 'owner.admin',
      password: 'StrongPass@2026!',
    });
    assert.equal(validId.success, true);

    stubMethod(User, 'findOne', () => ({
      select: async () => ({
        _id: '65f000000000000000000040',
        username: 'inactive.user',
        email: 'inactive@acme.local',
        status: ACCOUNT_STATUS.INACTIVE,
        passwordHash: 'hashed',
        invitationStatus: 'ACCEPTED',
        comparePassword: async (pw) => pw === 'Correct123',
      }),
    }));

    await assert.rejects(
      () => authService.loginUser({ identifier: 'inactive.user', password: 'WrongPassword' }),
      (err) => err.statusCode === 401
    );

    await assert.rejects(
      () => authService.loginUser({ identifier: 'inactive.user', password: 'Correct123' }),
      (err) => err.statusCode === 403
    );
  });
});
