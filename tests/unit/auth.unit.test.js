import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { env, validateEnv } = await import('../../src/config/env.js');
const { User } = await import('../../src/models/User.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { ACCOUNT_STATUS } = await import('../../src/constants/accountStatus.js');
const authService = await import('../../src/services/auth.service.js');
const {
  authenticate,
  authorizeRoles,
  enforceOrganizationScope,
  enforceBranchScope,
  buildTenantFilter,
} = await import('../../src/middlewares/auth.middleware.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  registerValidator,
  changePasswordValidator,
  loginValidator,
} = await import('../../src/validators/auth.validator.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 2 Authentication & Authorization', () => {
  it('validates required environment variables cleanly', () => {
    assert.doesNotThrow(() => validateEnv());
  });

  it('hashes passwords with bcrypt and verifies matches without exposing hashes', async () => {
    const hash = await User.hashPassword('Password123');
    assert.notEqual(hash, 'Password123');
    assert.ok(hash.startsWith('$2'));

    const user = new User({
      fullName: 'Unit Tester',
      email: 'unit@intellicall.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      status: ACCOUNT_STATUS.ACTIVE,
    });

    assert.equal(await user.comparePassword('Password123'), true);
    assert.equal(await user.comparePassword('WrongPass1'), false);

    const serialized = user.toJSON();
    assert.equal(serialized.passwordHash, undefined);
    assert.equal(serialized.resetPasswordTokenHash, undefined);

    const sanitized = authService.sanitizeUser(user);
    assert.equal(sanitized.passwordHash, undefined);
    assert.equal(sanitized.email, 'unit@intellicall.ai');
  });

  it('signs JWTs with expected claims and detects expiration', () => {
    const userId = new mongoose.Types.ObjectId();
    const orgId = new mongoose.Types.ObjectId();
    const branchId = new mongoose.Types.ObjectId();

    const token = authService.signAccessToken({
      _id: userId,
      role: ROLES.BRANCH_MANAGER,
      organizationId: orgId,
      branchId,
      tokenVersion: 3,
    });

    const decoded = jwt.verify(token, env.jwtSecret);
    assert.equal(decoded.sub, userId.toString());
    assert.equal(decoded.role, ROLES.BRANCH_MANAGER);
    assert.equal(decoded.organizationId, orgId.toString());
    assert.equal(decoded.branchId, branchId.toString());
    assert.equal(decoded.tokenVersion, 3);
  });

  it('validates auth payloads via Zod and rejects weak/invalid input', async () => {
    const badRegReq = {
      body: { fullName: 'A', email: 'not-email', password: 'weak' },
      params: {},
      query: {},
    };
    const regErr = await runMiddleware(validate(registerValidator), badRegReq);
    assert.equal(regErr.statusCode, 400);
    assert.ok(regErr.errors.length >= 2);

    const samePassReq = {
      body: { currentPassword: 'Password123', newPassword: 'Password123' },
      params: {},
      query: {},
    };
    const passErr = await runMiddleware(
      validate(changePasswordValidator),
      samePassReq
    );
    assert.equal(passErr.statusCode, 400);

    const okLoginReq = {
      body: { email: '  USER@IntelliCall.AI ', password: 'Password123' },
      params: {},
      query: {},
    };
    const loginErr = await runMiddleware(validate(loginValidator), okLoginReq);
    assert.equal(loginErr, null);
    assert.equal(okLoginReq.body.email, 'user@intellicall.ai');
  });

  it('blocks privileged role assignment and org/branch spoofing in registerUser', async () => {
    await assert.rejects(
      () =>
        authService.registerUser({
          fullName: 'Evil Admin',
          email: 'evil@intellicall.ai',
          password: 'Password123',
          role: ROLES.SUPER_ADMIN,
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        authService.registerUser({
          fullName: 'Org Spoofer',
          email: 'spoofer@intellicall.ai',
          password: 'Password123',
          organizationId: new mongoose.Types.ObjectId().toString(),
        }),
      (err) => err.statusCode === 403
    );
  });

  it('rejects unauthenticated requests and expired/malformed JWTs in authenticate', async () => {
    const missingErr = await runMiddleware(authenticate, { headers: {} });
    assert.equal(missingErr.statusCode, 401);

    const badJwtErr = await runMiddleware(authenticate, {
      headers: { authorization: 'Bearer bad.token.value' },
    });
    assert.equal(badJwtErr.statusCode, 401);

    const expiredJwt = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), tokenVersion: 0 },
      env.jwtSecret,
      { expiresIn: -10 }
    );
    const expiredErr = await runMiddleware(authenticate, {
      headers: { authorization: `Bearer ${expiredJwt}` },
    });
    assert.equal(expiredErr.statusCode, 401);
    assert.match(expiredErr.message, /expired/i);
  });

  it('enforces RBAC, organization scope, branch scope, and buildTenantFilter', async () => {
    const orgA = new mongoose.Types.ObjectId();
    const orgB = new mongoose.Types.ObjectId();
    const branch1 = new mongoose.Types.ObjectId();
    const branch2 = new mongoose.Types.ObjectId();

    const caller = {
      _id: new mongoose.Types.ObjectId(),
      role: ROLES.TELECALLER,
      organizationId: orgA,
      branchId: branch1,
    };
    const superAdmin = {
      _id: new mongoose.Types.ObjectId(),
      role: ROLES.SUPER_ADMIN,
      organizationId: orgA,
      branchId: null,
    };

    assert.equal(
      (await runMiddleware(authorizeRoles(ROLES.SUPER_ADMIN), { user: caller }))
        .statusCode,
      403
    );
    assert.equal(
      await runMiddleware(authorizeRoles(ROLES.SUPER_ADMIN), {
        user: superAdmin,
      }),
      null
    );

    assert.equal(
      (
        await runMiddleware(enforceOrganizationScope(), {
          user: caller,
          params: { organizationId: orgB.toString() },
        })
      ).statusCode,
      403
    );

    assert.equal(
      (
        await runMiddleware(enforceBranchScope(), {
          user: caller,
          params: { branchId: branch2.toString() },
        })
      ).statusCode,
      403
    );

    assert.equal(
      await runMiddleware(enforceBranchScope(), {
        user: superAdmin,
        params: { branchId: branch2.toString() },
      }),
      null
    );

    const callerFilter = buildTenantFilter(caller, branch2);
    assert.equal(String(callerFilter.organizationId), String(orgA));
    assert.equal(String(callerFilter.branchId), String(branch1));

    const adminFilter = buildTenantFilter(superAdmin, branch2);
    assert.equal(String(adminFilter.organizationId), String(orgA));
    assert.equal(String(adminFilter.branchId), String(branch2));
  });
});
