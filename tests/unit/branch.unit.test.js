import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { Branch } = await import('../../src/models/Branch.model.js');
const { BRANCH_STATUS } = await import('../../src/constants/branch.js');
const { ROLES } = await import('../../src/constants/roles.js');
const branchService = await import('../../src/services/branch.service.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createBranchValidator,
  updateBranchSettingsValidator,
  assignBranchManagerValidator,
  updateBranchStatusValidator,
} = await import('../../src/validators/branch.validator.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 4 Branch Management', () => {
  it('applies schema defaults, uppercases code, and strips __v on Branch model', () => {
    const branch = new Branch({
      organizationId: new mongoose.Types.ObjectId(),
      name: 'Bengaluru HQ',
      code: 'blr_hq',
      phone: '+919876543210',
      createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(branch.code, 'BLR_HQ');
    assert.equal(branch.status, BRANCH_STATUS.ACTIVE);
    assert.equal(branch.timezone, 'Asia/Kolkata');
    assert.equal(branch.workingHours.start, '09:00');
    assert.equal(branch.settings.callRecordingEnabled, false);
    assert.equal(branch.toJSON().__v, undefined);
  });

  it('validates branch payloads strictly via Zod', async () => {
    const okReq = {
      body: {
        name: 'Mumbai West',
        code: 'mum_w',
        phone: '+919811112222',
        timezone: 'Asia/Kolkata',
      },
      params: {},
      query: {},
    };
    assert.equal(
      await runMiddleware(validate(createBranchValidator), okReq),
      null
    );
    assert.equal(okReq.body.code, 'MUM_W');

    const badSettings = {
      params: { branchId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { workingHours: { start: '99:00' } },
    };
    const settingsErr = await runMiddleware(
      validate(updateBranchSettingsValidator),
      badSettings
    );
    assert.equal(settingsErr.statusCode, 400);

    const badManager = {
      params: { branchId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { managerId: 'invalid-id' },
    };
    const mgrErr = await runMiddleware(
      validate(assignBranchManagerValidator),
      badManager
    );
    assert.equal(mgrErr.statusCode, 400);

    const badStatus = {
      params: { branchId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { status: 'ARCHIVED' },
    };
    const statusErr = await runMiddleware(
      validate(updateBranchStatusValidator),
      badStatus
    );
    assert.equal(statusErr.statusCode, 400);
  });

  it('enforces SUPER_ADMIN and organization assignment guards in branchService', async () => {
    const orgId = new mongoose.Types.ObjectId();

    await assert.rejects(
      () =>
        branchService.createBranch({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.BRANCH_MANAGER,
            organizationId: orgId,
          },
          payload: {
            name: 'Unauthorized Branch',
            code: 'UNAUTH',
            phone: '1234567',
          },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        branchService.createBranch({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.SUPER_ADMIN,
            organizationId: null,
          },
          payload: {
            name: 'No Org Branch',
            code: 'NOORG',
            phone: '1234567',
          },
        }),
      (err) => err.statusCode === 403
    );
  });
});
