import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { Customer } = await import('../../src/models/Customer.model.js');
const {
  CUSTOMER_STATUS,
  DUPLICATE_REVIEW_STATUS,
} = await import('../../src/constants/customer.js');
const { ROLES } = await import('../../src/constants/roles.js');
const customerService = await import('../../src/services/customer.service.js');
const { validate } = await import('../../src/middlewares/validate.middleware.js');
const {
  createCustomerValidator,
  addCustomerNoteValidator,
  reviewDuplicateValidator,
} = await import('../../src/validators/customer.validator.js');
const {
  parseCsvText,
  sanitizeCsvCell,
  serializeToCsv,
} = await import('../../src/utils/csv.js');
const { getPhoneMatchTail, normalizePhone } = await import(
  '../../src/utils/phone.js'
);

const runMiddleware = (middleware, req) =>
  new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err || null));
  });

describe('Unit: Phase 7 Customer CRM, Phone & CSV Security', () => {
  it('normalizes phones and extracts trailing digits consistently', () => {
    assert.equal(normalizePhone('+91 98765-43210'), '+919876543210');
    assert.equal(normalizePhone('(080) 4123-4567'), '08041234567');
    assert.equal(getPhoneMatchTail('+919876543210'), '9876543210');
  });

  it('neutralizes CSV formula injection payloads and parses quoted CSV rows', () => {
    assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), "'=CMD|\"/C calc\"!A0".replace(/(.+)/, (m) => `"${m.replace(/"/g, '""')}"`));
    assert.equal(sanitizeCsvCell('+1234'), "'+1234");
    assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");

    const csv = serializeToCsv(
      [
        { key: 'name', label: 'Name' },
        { key: 'note', label: 'Note' },
      ],
      [{ name: '=HYPERLINK("http://evil")', note: 'Hello, world' }]
    );
    assert.ok(csv.includes("'=HYPERLINK"));
    assert.ok(csv.includes('"Hello, world"'));

    const parsed = parseCsvText(
      'name,primaryPhone,email\n"Doe, Jane",+919876543210,jane@acme.com\n'
    );
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].name, 'Doe, Jane');
    assert.equal(parsed[0].primaryPhone, '+919876543210');
  });

  it('applies Customer model defaults and validates payloads strictly', async () => {
    const customer = new Customer({
      customerCode: 'cus_001',
      organizationId: new mongoose.Types.ObjectId(),
      branchId: new mongoose.Types.ObjectId(),
      name: 'Rajesh Gupta',
      primaryPhone: '+919876543210',
      normalizedPhone: '+919876543210',
      tags: ['vip', 'fintech'],
      createdBy: new mongoose.Types.ObjectId(),
    });

    assert.equal(customer.customerCode, 'CUS_001');
    assert.equal(customer.status, CUSTOMER_STATUS.ACTIVE);
    assert.equal(
      customer.duplicateReviewStatus,
      DUPLICATE_REVIEW_STATUS.NONE
    );
    assert.deepEqual(customer.tags, ['VIP', 'FINTECH']);
    assert.equal(customer.toJSON().__v, undefined);

    const okCreate = {
      body: {
        branchId: new mongoose.Types.ObjectId().toString(),
        name: 'Meera Iyer',
        primaryPhone: '+919811112222',
        tags: ['inbound'],
      },
      params: {},
      query: {},
    };
    assert.equal(
      await runMiddleware(validate(createCustomerValidator), okCreate),
      null
    );
    assert.deepEqual(okCreate.body.tags, ['INBOUND']);

    const badNote = {
      params: { customerId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { content: '   ' },
    };
    assert.equal(
      (await runMiddleware(validate(addCustomerNoteValidator), badNote))
        .statusCode,
      400
    );

    const badReview = {
      params: { customerId: new mongoose.Types.ObjectId().toString() },
      query: {},
      body: { duplicateReviewStatus: 'AUTO_MERGE' },
    };
    assert.equal(
      (await runMiddleware(validate(reviewDuplicateValidator), badReview))
        .statusCode,
      400
    );
  });

  it('blocks EMPLOYEE privileged export/import and telecaller cross-branch creation in customerService', async () => {
    const orgId = new mongoose.Types.ObjectId();
    const b1 = new mongoose.Types.ObjectId();
    const b2 = new mongoose.Types.ObjectId();

    await assert.rejects(
      () =>
        customerService.exportCustomersToCsv({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.EMPLOYEE,
            organizationId: orgId,
            branchId: b1,
          },
          query: {},
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        customerService.importCustomersFromCsv({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.EMPLOYEE,
            organizationId: orgId,
            branchId: b1,
          },
          branchId: b1.toString(),
          csvBuffer: Buffer.from('name,primaryPhone\nTest,+919999999999'),
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        customerService.exportCustomersToCsv({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.TELECALLER,
            organizationId: orgId,
            branchId: b1,
          },
          query: {},
        }),
      (err) => err.statusCode === 403
    );

    await assert.rejects(
      () =>
        customerService.listCustomers({
          actor: {
            _id: new mongoose.Types.ObjectId(),
            role: ROLES.BRANCH_MANAGER,
            organizationId: orgId,
            branchId: b1,
          },
          query: { branchId: b2.toString() },
        }),
      (err) => err.statusCode === 403
    );
  });
});
