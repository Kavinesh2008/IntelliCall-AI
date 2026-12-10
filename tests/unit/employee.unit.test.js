import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { User } = await import('../../src/models/User.model.js');
const { WORK_STATUS } = await import('../../src/constants/employee.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { sanitizeUser } = await import('../../src/services/auth.service.js');
const employeeService = await import('../../src/services/employee.service.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createEmployeeValidator,
  changeEmployeeRoleValidator,
  updateEmployeeWorkStatusValidator,
  listEmployeesValidator,
} = await import('../../src/validators/employee.validator.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 5 Employee Management', () => {
  it('applies employee defaults and sanitizes sensitive fields', async () => {
    const hash = await User.hashPassword('Password123');
    const user = new User({
      employeeId: 'emp_001',
      fullName: 'Rohan Mehta',
      email: 'rohan@intellicall.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      skills: ['saas', 'inbound'],
      languages: ['en', 'hi'],
    });

    assert.equal(user.employeeId, 'EMP_001');
    assert.equal(user.workStatus, WORK_STATUS.AVAILABLE);
    assert.equal(user.isAvailableForLeads, true);
    assert.equal(user.maxLeadCapacity, 50);
    assert.deepEqual(user.skills, ['SAAS', 'INBOUND']);
    assert.deepEqual(user.languages, ['EN', 'HI']);

    const dto = sanitizeUser(user);
    assert.equal(dto.passwordHash, undefined);
    assert.equal(dto.workStatus, WORK_STATUS.AVAILABLE);
    assert.deepEqual(dto.skills, ['SAAS', 'INBOUND']);
  });

  it('validates employee payloads and filters strictly via Zod', async () => {
    const okCreate = {
      body: {
        fullName: 'Anita Roy',
        email: 'anita@intellicall.ai',
        password: 'Password123',
        role: ROLES.TELECALLER,
        skills: ['outbound'],
      },
      params: {},
      query: {},
    };
    assert.equal(
      await runMiddleware(validate(createEmployeeValidator), okCreate),
      null
    );
    assert.deepEqual(okCreate.body.skills, ['OUTBOUND']);

    const badRole = {
      params: { employeeId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { role: 'ADMIN_GOD' },
    };
    assert.equal(
      (await runMiddleware(validate(changeEmployeeRoleValidator), badRole))
        .statusCode,
      400
    );

    const emptyWorkStatus = {
      params: { employeeId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: {},
    };
    assert.equal(
      (
        await runMiddleware(
          validate(updateEmployeeWorkStatusValidator),
          emptyWorkStatus
        )
      ).statusCode,
      400
    );

    const listReq = {
      params: {},
      body: {},
      query: { isAvailableForLeads: 'true', skill: 'fintech' },
    };
    assert.equal(
      await runMiddleware(validate(listEmployeesValidator), listReq),
      null
    );
    assert.equal(listReq.query.isAvailableForLeads, true);
    assert.equal(listReq.query.skill, 'FINTECH');
  });

  it('blocks self role change, SUPER_ADMIN escalation, and unauthorized directory listing', async () => {
    const userId = new mongoose.Types.ObjectId();
    const orgId = new mongoose.Types.ObjectId();
    const branchId = new mongoose.Types.ObjectId();

    await assert.rejects(
      () =>
        employeeService.changeEmployeeRole({
          actor: {
            _id: userId,
            role: ROLES.SUPER_ADMIN,
            organizationId: orgId,
          },
          employeeId: userId.toString(),
          role: ROLES.BRANCH_MANAGER,
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        employeeService.changeEmployeeRole({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.SUPER_ADMIN,
            organizationId: orgId,
          },
          employeeId: userId.toString(),
          role: ROLES.SUPER_ADMIN,
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        employeeService.listEmployees({
          actor: {
            _id: userId,
            role: ROLES.TELECALLER,
            organizationId: orgId,
            branchId,
          },
          query: {},
        }),
      (err) => err.statusCode === 403
    );
  });
});
