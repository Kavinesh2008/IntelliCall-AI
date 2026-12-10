import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { Organization } = await import('../../src/models/Organization.model.js');
const {
  ORGANIZATION_STATUS,
  SUBSCRIPTION_PLANS,
} = await import('../../src/constants/organization.js');
const { ROLES } = await import('../../src/constants/roles.js');
const organizationService = await import(
  '../../src/services/organization.service.js'
);
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createOrganizationValidator,
  updateOrganizationValidator,
  updateOrganizationSettingsValidator,
  updateOrganizationStatusValidator,
} = await import('../../src/validators/organization.validator.js');
const {
  parsePagination,
  buildPaginationMeta,
  escapeRegex,
} = await import('../../src/utils/pagination.js');

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 3 Organization Management & Pagination', () => {
  it('parses pagination bounds and escapes regex safely', () => {
    assert.deepEqual(parsePagination({ page: '0', limit: '500' }), {
      page: 1,
      limit: 100,
      skip: 0,
    });
    assert.deepEqual(parsePagination({ page: '3', limit: '15' }), {
      page: 3,
      limit: 15,
      skip: 30,
    });
    assert.deepEqual(buildPaginationMeta({ total: 35, page: 2, limit: 15 }), {
      total: 35,
      page: 2,
      limit: 15,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
    assert.equal(escapeRegex('acme.*(corp)+'), 'acme\\.\\*\\(corp\\)\\+');
  });

  it('applies schema defaults and strips __v on Organization model', () => {
    const org = new Organization({
      name: 'Acme TeleSales Pvt Ltd',
      code: 'acme_01',
      contactEmail: 'OPS@ACME.COM',
      contactPhone: '+919876543210',
      createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(org.code, 'ACME_01');
    assert.equal(org.contactEmail, 'ops@acme.com');
    assert.equal(org.status, ORGANIZATION_STATUS.ACTIVE);
    assert.equal(org.subscription.plan, SUBSCRIPTION_PLANS.TRIAL);
    assert.equal(org.settings.callRecordingEnabled, false);
    assert.equal(org.limits.maxBranches, 5);
    assert.equal(org.toJSON().__v, undefined);
  });

  it('validates organization request payloads strictly', async () => {
    const validReq = {
      body: {
        name: 'IntelliCall Corp',
        code: 'ic_corp',
        contactEmail: 'admin@intellicall.ai',
        contactPhone: '+919999988888',
      },
      params: {},
      query: {},
    };
    assert.equal(
      await runMiddleware(validate(createOrganizationValidator), validReq),
      null
    );
    assert.equal(validReq.body.code, 'IC_CORP');

    const badTimeReq = {
      params: { organizationId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: {
        workingHours: { start: '25:99' },
      },
    };
    const timeErr = await runMiddleware(
      validate(updateOrganizationSettingsValidator),
      badTimeReq
    );
    assert.equal(timeErr.statusCode, 400);

    const emptyUpdateReq = {
      params: { organizationId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: {},
    };
    const emptyErr = await runMiddleware(
      validate(updateOrganizationValidator),
      emptyUpdateReq
    );
    assert.equal(emptyErr.statusCode, 400);

    const badStatusReq = {
      params: { organizationId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { status: 'DELETED' },
    };
    const statusErr = await runMiddleware(
      validate(updateOrganizationStatusValidator),
      badStatusReq
    );
    assert.equal(statusErr.statusCode, 400);
  });

  it('blocks non-SUPER_ADMIN and cross-organization access in organizationService', async () => {
    const orgA = new mongoose.Types.ObjectId();
    const orgB = new mongoose.Types.ObjectId();

    await assert.rejects(
      () =>
        organizationService.createOrganization({
          actor: { _id: new mongoose.Types.ObjectId(), role: ROLES.BRANCH_MANAGER },
          payload: {
            name: 'Blocked Org',
            code: 'BLK',
            contactEmail: 'a@b.com',
            contactPhone: '1234567',
          },
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        organizationService.createOrganization({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.SUPER_ADMIN,
            organizationId: orgA,
          },
          payload: {
            name: 'Second Org',
            code: 'SECOND',
            contactEmail: 'a@b.com',
            contactPhone: '1234567',
          },
        }),
      (err) => err.statusCode === 409
    );

    await assert.rejects(
      () =>
        organizationService.getOrganizationById({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.SUPER_ADMIN,
            organizationId: orgA,
          },
          organizationId: orgB.toString(),
        }),
      (err) => err.statusCode === 403
    );
  });
});
