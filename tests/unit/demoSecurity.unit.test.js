import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES } from '../../src/constants/roles.js';
import { restrictDemoAccount } from '../../src/middlewares/auth.middleware.js';
import { User } from '../../src/models/User.model.js';
import { changeUserPassword, sanitizeUser } from '../../src/services/auth.service.js';

test('Unit: Demo Account Security & Isolation', async (t) => {
  await t.test('User schema defaults isDemoAccount to false for real users', () => {
    const user = new User({
      fullName: 'Real Org Admin',
      email: 'real.admin@company.example',
      passwordHash: '$2b$12$examplehashvalueexamplehashvalue123456',
      role: ROLES.SUPER_ADMIN,
    });
    assert.equal(user.isDemoAccount, false);
    const json = user.toJSON();
    assert.equal(json.passwordHash, undefined);
  });

  await t.test('sanitizeUser exposes isDemoAccount boolean and strips sensitive fields', () => {
    const fakeDoc = {
      _id: '675000000000000000000101',
      fullName: 'Demo Super Admin',
      email: 'admin@intellicall.demo',
      role: ROLES.SUPER_ADMIN,
      isDemoAccount: true,
      canMakeCalls: false,
      status: 'ACTIVE',
      passwordHash: 'secret',
    };
    const sanitized = sanitizeUser(fakeDoc);
    assert.equal(sanitized.isDemoAccount, true);
    assert.equal(sanitized.passwordHash, undefined);
  });

  await t.test('restrictDemoAccount blocks demo users with 403 and allows real users', () => {
    const middleware = restrictDemoAccount('Blocked in demo mode');
    let blockedErr = null;
    middleware({ user: { isDemoAccount: true } }, {}, (err) => {
      blockedErr = err;
    });
    assert.ok(blockedErr);
    assert.equal(blockedErr.statusCode, 403);
    assert.match(blockedErr.message, /Blocked in demo mode/);

    let allowedErr = 'UNSET';
    middleware({ user: { isDemoAccount: false } }, {}, (err) => {
      allowedErr = err;
    });
    assert.equal(allowedErr, undefined);
  });

  await t.test('changeUserPassword refuses modifying password for demo accounts', async () => {
    const originalFindById = User.findById;
    User.findById = () => ({
      select: async () => ({
        _id: '675000000000000000000101',
        isDemoAccount: true,
      }),
    });

    try {
      await assert.rejects(
        () =>
          changeUserPassword('675000000000000000000101', {
            currentPassword: 'OldPassword123!',
            newPassword: 'NewPassword123!',
          }),
        (err) => err?.statusCode === 403 && /Demo account passwords/i.test(err.message)
      );
    } finally {
      User.findById = originalFindById;
    }
  });
});
