import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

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
const { Branch } = await import('../../src/models/Branch.model.js');
const { Customer } = await import('../../src/models/Customer.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const {
  CUSTOMER_STATUS,
  DUPLICATE_REVIEW_STATUS,
} = await import('../../src/constants/customer.js');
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

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();
  return { status: response.status, body: data };
};

describe('Integration: Phase 7 Customer CRM', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    assertActiveTestDatabase();
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Branch.deleteMany({}),
      Customer.deleteMany({}),
    ]);

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    assertActiveTestDatabase();
    await Promise.all([
      User.deleteMany({}),
      Organization.deleteMany({}),
      Branch.deleteMany({}),
      Customer.deleteMany({}),
    ]);
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectTestDB();
  });

  it('creates customers, prevents exact duplicates, flags potential duplicates for manual review, and records timeline/history', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'admin@custtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'CRM Org',
      code: 'CRMORG',
      contactEmail: 'crm@test.ai',
      contactPhone: '+919876543210',
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const branch1 = await Branch.create({
      organizationId: org._id,
      name: 'Branch 1',
      code: 'BR1',
      phone: '+918011110001',
      createdBy: admin._id,
    });

    const tc1 = await User.create({
      fullName: 'TC 1',
      email: 'tc1@custtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: branch1._id,
    });
    const tc2 = await User.create({
      fullName: 'TC 2',
      email: 'tc2@custtest.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: branch1._id,
    });

    const adminToken = authService.signAccessToken(admin);
    const tc1Token = authService.signAccessToken(tc1);
    const tc2Token = authService.signAccessToken(tc2);

    // TC1 creates customer
    const c1 = await request('/customers', {
      method: 'POST',
      token: tc1Token,
      body: {
        name: 'Vikram Singh',
        primaryPhone: '+91 98765-43210',
        email: 'vikram@client.com',
        company: 'Acme Ltd',
        initialNote: 'Interested in enterprise plan',
      },
    });
    assert.equal(c1.status, 201);
    const customer1Id = c1.body.data.customer._id;

    // Exact normalized phone duplicate rejected (409)
    const exactDup = await request('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        branchId: branch1._id.toString(),
        name: 'Vikram Clone',
        primaryPhone: '+919876543210',
      },
    });
    assert.equal(exactDup.status, 409);

    // Potential duplicate (different phone, same email) is flagged, NOT auto-merged
    const potentialDup = await request('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        branchId: branch1._id.toString(),
        name: 'Vikram Alt',
        primaryPhone: '+919876500000',
        email: 'vikram@client.com',
      },
    });
    assert.equal(potentialDup.status, 201);
    assert.equal(
      potentialDup.body.data.customer.duplicateReviewStatus,
      DUPLICATE_REVIEW_STATUS.FLAGGED
    );
    assert.ok(potentialDup.body.data.duplicateWarning);

    // TC2 cannot view TC1's assigned customer
    assert.equal(
      (await request(`/customers/${customer1Id}`, { token: tc2Token })).status,
      403
    );

    // TC1 adds note & updates status
    const noteRes = await request(`/customers/${customer1Id}/notes`, {
      method: 'POST',
      token: tc1Token,
      body: { content: 'Requested pricing sheet' },
    });
    assert.equal(noteRes.status, 201);

    const updateRes = await request(`/customers/${customer1Id}`, {
      method: 'PATCH',
      token: tc1Token,
      body: {
        status: CUSTOMER_STATUS.CONTACTED,
        statusReason: 'Spoke on initial call',
      },
    });
    assert.equal(updateRes.status, 200);

    const historyRes = await request(`/customers/${customer1Id}/history`, {
      token: tc1Token,
    });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.data.notes.length, 2);
    assert.equal(historyRes.body.data.statusHistory.length, 2);
  });

  it('supports CSV import validation and formula-safe CSV export', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'csv@custtest.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'CSV Org',
      code: 'CSVORG',
      contactEmail: 'csv@test.ai',
      contactPhone: '+919876543210',
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const branch = await Branch.create({
      organizationId: org._id,
      name: 'HQ',
      code: 'HQ',
      phone: '+918011110099',
      createdBy: admin._id,
    });
    const adminToken = authService.signAccessToken(admin);

    const csvPayload = [
      'name,primaryPhone,email,company,tags',
      '=EvilFormula,+919811111111,evil@test.com,Evil Corp,VIP|SAAS',
      'Valid User,+919822222222,valid@test.com,Good Corp,INBOUND',
      'Duplicate Row,+919822222222,dup@test.com,Dup Corp,',
      'Bad,123,bad-email,Bad Corp,',
    ].join('\n');

    const form = new FormData();
    form.append(
      'file',
      new Blob([csvPayload], { type: 'text/csv' }),
      'customers.csv'
    );

    const importRes = await fetch(
      `${baseUrl}/customers/import?branchId=${branch._id.toString()}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: form,
      }
    );
    const importJson = await importRes.json();
    assert.equal(importRes.status, 200);
    assert.equal(importJson.data.importedCount, 2);
    assert.equal(importJson.data.skippedDuplicatesCount, 1);
    assert.equal(importJson.data.failedCount, 1);

    const exportRes = await request('/customers/export', { token: adminToken });
    assert.equal(exportRes.status, 200);
    assert.ok(exportRes.body.includes("'=EvilFormula"));
  });
});
