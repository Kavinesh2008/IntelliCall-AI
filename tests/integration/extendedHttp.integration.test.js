import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';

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
const { Team } = await import('../../src/models/Team.model.js');
const { Customer } = await import('../../src/models/Customer.model.js');
const { Lead } = await import('../../src/models/Lead.model.js');
const { LeadAssignment } = await import(
  '../../src/models/LeadAssignment.model.js'
);
const { Call } = await import('../../src/models/Call.model.js');
const { CallRecording } = await import(
  '../../src/models/CallRecording.model.js'
);
const { FollowUp } = await import('../../src/models/FollowUp.model.js');
const { Task } = await import('../../src/models/Task.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const authService = await import('../../src/services/auth.service.js');

let server;
let baseUrl;

const cleanAll = () => {
  assertActiveTestDatabase();
  return Promise.all([
    User.deleteMany({}),
    Organization.deleteMany({}),
    Branch.deleteMany({}),
    Team.deleteMany({}),
    Customer.deleteMany({}),
    Lead.deleteMany({}),
    LeadAssignment.deleteMany({}),
    Call.deleteMany({}),
    CallRecording.deleteMany({}),
    FollowUp.deleteMany({}),
    Task.deleteMany({}),
    mongoose.connection.db.collection('auditlogs').deleteMany({}),
  ]);
};

const request = async (
  path,
  { method = 'GET', body, token, headers: extraHeaders = {} } = {}
) => {
  const headers = { ...extraHeaders };
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });

  const ct = response.headers.get('content-type') || '';
  return {
    status: response.status,
    headers: response.headers,
    body: ct.includes('application/json')
      ? await response.json()
      : await response.text(),
  };
};

const createTenantFixture = async (suffix = 'A', phone = '+918011110000') => {
  const hash = await User.hashPassword('Password123');
  const admin = await User.create({
    fullName: `Admin ${suffix}`,
    email: `admin-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.SUPER_ADMIN,
  });

  const org = await Organization.create({
    name: `Org ${suffix}`,
    code: `ORG${suffix}`,
    contactEmail: `ops-${suffix.toLowerCase()}@intellicall.ai`,
    contactPhone: '+919800000001',
    settings: { callRecordingEnabled: true },
    createdBy: admin._id,
  });
  admin.organizationId = org._id;
  await admin.save();

  const branch = await Branch.create({
    organizationId: org._id,
    name: `Main Branch ${suffix}`,
    code: 'MAIN',
    phone,
    settings: { callRecordingEnabled: true },
    createdBy: admin._id,
  });

  const branchTwo = await Branch.create({
    organizationId: org._id,
    name: `Secondary Branch ${suffix}`,
    code: `SEC${suffix}`,
    phone: `+91802222000${suffix.charCodeAt(0) % 10}`,
    settings: { callRecordingEnabled: true },
    createdBy: admin._id,
  });

  const manager = await User.create({
    fullName: `Manager ${suffix}`,
    email: `mgr-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.BRANCH_MANAGER,
    organizationId: org._id,
    branchId: branch._id,
    phone: '+919111111111',
  });

  branch.managerId = manager._id;
  await branch.save();

  const teamLeadA = await User.create({
    fullName: `Team Lead ${suffix}1`,
    email: `tl1-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.TEAM_LEADER,
    organizationId: org._id,
    branchId: branch._id,
    phone: '+919222222221',
  });

  const teamA = await Team.create({
    organizationId: org._id,
    branchId: branch._id,
    name: `Team ${suffix} Alpha`,
    code: `ALPHA${suffix}`,
    teamLeaderId: teamLeadA._id,
    createdBy: manager._id,
  });
  teamLeadA.teamId = teamA._id;
  await teamLeadA.save();

  const teamB = await Team.create({
    organizationId: org._id,
    branchId: branch._id,
    name: `Team ${suffix} Beta`,
    code: `BETA${suffix}`,
    createdBy: manager._id,
  });

  const tcA = await User.create({
    fullName: `Telecaller ${suffix} Alpha`,
    email: `tca-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.TELECALLER,
    organizationId: org._id,
    branchId: branch._id,
    teamId: teamA._id,
    phone: '+919333333331',
    isAvailableForLeads: true,
    maxLeadCapacity: 50,
  });

  const tcB = await User.create({
    fullName: `Telecaller ${suffix} Beta`,
    email: `tcb-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.TELECALLER,
    organizationId: org._id,
    branchId: branch._id,
    teamId: teamB._id,
    phone: '+919333333332',
    isAvailableForLeads: true,
    maxLeadCapacity: 50,
  });

  const employee = await User.create({
    fullName: `General Employee ${suffix}`,
    email: `emp-${suffix.toLowerCase()}@intellicall.ai`,
    passwordHash: hash,
    role: ROLES.EMPLOYEE,
    organizationId: org._id,
    branchId: branch._id,
  });

  const login = async (email) =>
    (await authService.loginUser({ email, password: 'Password123' }))
      .accessToken;

  return {
    org,
    branch,
    branchTwo,
    teamA,
    teamB,
    admin,
    manager,
    teamLeadA,
    tcA,
    tcB,
    employee,
    tokens: {
      admin: await login(admin.email),
      manager: await login(manager.email),
      teamLeadA: await login(teamLeadA.email),
      tcA: await login(tcA.email),
      tcB: await login(tcB.email),
      employee: await login(employee.email),
    },
  };
};

describe('Integration: Extended HTTP Suites (Webhooks, CSV Import, Reports Export, Follow-ups, Tasks & Team Leader Isolation)', () => {
  before(async () => {
    validateEnv();
    await connectTestDB();
    await cleanAll();
    server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  });

  beforeEach(cleanAll);

  after(async () => {
    if (server) await new Promise((r) => server.close(r));
    await disconnectTestDB();
  });

  it('telephony webhooks: enforces secret auth, Zod validation, idempotency, out-of-order guard & cross-tenant branch isolation', async () => {
    const sharedPhone = '+918099990000';
    const tenantA = await createTenantFixture('A', sharedPhone);
    const tenantB = await createTenantFixture('B', sharedPhone);

    const custB = await Customer.create({
      customerCode: 'CUS-B001',
      organizationId: tenantB.org._id,
      branchId: tenantB.branch._id,
      name: 'Customer B',
      primaryPhone: '+919876500002',
      normalizedPhone: '+919876500002',
      assignedTo: tenantB.tcA._id,
      createdBy: tenantB.manager._id,
    });

    const custARes = await request('/customers', {
      method: 'POST',
      token: tenantA.tokens.manager,
      body: { name: 'Lead Cust A', primaryPhone: '+919876500001' },
    });
    assert.equal(custARes.status, 201);

    const leadARes = await request('/leads', {
      method: 'POST',
      token: tenantA.tokens.manager,
      body: {
        title: 'Tenant A Call Lead',
        customerId: custARes.body.data.customer._id,
        assignedTo: tenantA.tcA._id.toString(),
      },
    });
    assert.equal(leadARes.status, 201);
    const leadA = leadARes.body.data.lead;

    const callRes = await request('/calls', {
      method: 'POST',
      token: tenantA.tokens.tcA,
      body: { leadId: leadA._id, recordingConsent: true, enableRecording: true },
    });
    assert.equal(callRes.status, 201);
    const call = callRes.body.data.call;

    const prevSecret = process.env.MOCK_WEBHOOK_SECRET;
    process.env.MOCK_WEBHOOK_SECRET = 'webhook_test_secret_xyz';

    try {
      // Invalid webhook secret -> 401
      const unauthHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'wrong' },
        body: { providerCallSid: call.providerCallSid, status: 'completed' },
      });
      assert.equal(unauthHook.status, 401);

      // Missing status / invalid payload -> 400
      const invalidHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: { providerCallSid: call.providerCallSid },
      });
      assert.equal(invalidHook.status, 400);

      // Non-existent CallSid -> 404
      const missingCallHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: { providerCallSid: 'MOCK_SID_UNKNOWN', status: 'completed' },
      });
      assert.equal(missingCallHook.status, 404);

      // Valid completion with recording -> 200
      const okHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: {
          providerCallSid: call.providerCallSid,
          status: 'completed',
          durationSeconds: 95,
          simulateRecording: true,
          eventKey: 'evt-complete-1',
        },
      });
      assert.equal(okHook.status, 200);
      assert.equal(okHook.body.data.duplicate, false);
      assert.equal(okHook.body.data.call.status, 'COMPLETED');

      // Duplicate webhook delivery -> idempotent (duplicate: true)
      const dupHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: {
          providerCallSid: call.providerCallSid,
          status: 'completed',
          durationSeconds: 95,
          eventKey: 'evt-complete-1',
        },
      });
      assert.equal(dupHook.status, 200);
      assert.equal(dupHook.body.data.duplicate, true);

      // Out-of-order regression RINGING after COMPLETED -> 200 without overwriting COMPLETED
      const staleHook = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: {
          providerCallSid: call.providerCallSid,
          status: 'ringing',
          eventKey: 'evt-stale-ringing',
        },
      });
      assert.equal(staleHook.status, 200);
      assert.equal(staleHook.body.data.call.status, 'COMPLETED');

      // Incoming webhook with branchCode but without organizationCode -> 400
      const branchOnlyIncoming = await request(
        '/telephony/webhooks/mock/incoming',
        {
          method: 'POST',
          headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
          body: {
            CallSid: 'IN_NO_ORG_1',
            From: '+919876500002',
            To: sharedPhone,
            branchCode: 'MAIN',
          },
        }
      );
      assert.equal(branchOnlyIncoming.status, 400);

      // Ambiguous shared phone across two orgs without organizationCode -> 409 Conflict
      const ambiguousIncoming = await request(
        '/telephony/webhooks/mock/incoming',
        {
          method: 'POST',
          headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
          body: {
            CallSid: 'IN_AMBIG_1',
            From: '+919876500002',
            To: sharedPhone,
          },
        }
      );
      assert.equal(ambiguousIncoming.status, 409);

      // Explicit organizationCode + branchCode routes cleanly to Tenant B (never Tenant A)
      const orgScopedIncoming = await request(
        '/telephony/webhooks/mock/incoming',
        {
          method: 'POST',
          headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
          body: {
            CallSid: 'IN_SCOPED_B_1',
            From: '+919876500002',
            To: sharedPhone,
            organizationCode: 'ORGB',
            branchCode: 'MAIN',
          },
        }
      );
      assert.equal(orgScopedIncoming.status, 200);
      assert.equal(orgScopedIncoming.body.data.duplicate, false);
      assert.equal(
        orgScopedIncoming.body.data.call.organizationId,
        tenantB.org._id.toString()
      );
      assert.equal(
        orgScopedIncoming.body.data.call.customerId,
        custB._id.toString()
      );

      // Production rejection for simulated webhooks -> 403
      process.env.NODE_ENV = 'production';
      const prodRejected = await request('/telephony/webhooks/mock/status', {
        method: 'POST',
        headers: { 'x-mock-webhook-secret': 'webhook_test_secret_xyz' },
        body: { providerCallSid: call.providerCallSid, status: 'completed' },
      });
      assert.equal(prodRejected.status, 403);
    } finally {
      process.env.NODE_ENV = 'test';
      if (prevSecret === undefined) delete process.env.MOCK_WEBHOOK_SECRET;
      else process.env.MOCK_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('CSV lead import: validates auth, role RBAC, branch isolation, empty uploads & imports valid rows', async () => {
    const tenant = await createTenantFixture('I');

    // Unauthenticated -> 401
    const unauth = await request('/leads/import', { method: 'POST' });
    assert.equal(unauth.status, 401);

    // Telecaller forbidden -> 403
    const formForTc = new FormData();
    formForTc.append(
      'file',
      new Blob(['title,customerName,phone\nCall Lead,Riya,+919811112222'], {
        type: 'text/csv',
      }),
      'leads.csv'
    );
    const tcImport = await request('/leads/import', {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: formForTc,
    });
    assert.equal(tcImport.status, 403);

    // Missing file -> 400
    const missingFile = await request('/leads/import', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: new FormData(),
    });
    assert.equal(missingFile.status, 400);

    // Branch Manager attempting import into another branch -> 403
    const crossBranchForm = new FormData();
    crossBranchForm.append(
      'file',
      new Blob(['title,customerName,phone\nLead Two,Dev,+919811113333'], {
        type: 'text/csv',
      }),
      'leads.csv'
    );
    const crossBranchRes = await request(
      `/leads/import?branchId=${tenant.branchTwo._id.toString()}`,
      {
        method: 'POST',
        token: tenant.tokens.manager,
        body: crossBranchForm,
      }
    );
    assert.equal(crossBranchRes.status, 403);

    // Valid CSV with 2 good rows and 1 invalid row
    const validCsv = [
      'title,customerName,phone,priority,source,expectedValue',
      'Enterprise Upgrade,Aarav Nair,+919844445555,HIGH,WEBSITE,120000',
      'BadRow,,12',
      'Annual Renewal,Meera Joshi,+919844446666,MEDIUM,REFERRAL,50000',
    ].join('\n');
    const validForm = new FormData();
    validForm.append(
      'file',
      new Blob([validCsv], { type: 'text/csv' }),
      'leads.csv'
    );

    const okImport = await request('/leads/import', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: validForm,
    });
    assert.equal(okImport.status, 200);
    assert.equal(okImport.body.data.importedCount, 2);
    assert.equal(okImport.body.data.failedCount, 1);

    const dbCount = await Lead.countDocuments({ organizationId: tenant.org._id });
    assert.equal(dbCount, 2);
  });

  it('report exports: enforces RBAC, neutralizes CSV formula injection & isolates organizations', async () => {
    const tenantA = await createTenantFixture('R1', '+918055550001');
    const tenantB = await createTenantFixture('R2', '+918055550002');

    // Create a user with formula-like fullName in Tenant A to verify CSV neutralization
    const hash = await User.hashPassword('Password123');
    await User.create({
      fullName: '=HYPERLINK("http://evil.example","Click")',
      email: 'formula-emp@intellicall.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: tenantA.org._id,
      branchId: tenantA.branch._id,
      teamId: tenantA.teamA._id,
    });

    // Unauthenticated -> 401
    assert.equal((await request('/reports/export')).status, 401);

    // Telecaller forbidden -> 403
    assert.equal(
      (
        await request('/reports/export?reportType=employees', {
          token: tenantA.tokens.tcA,
        })
      ).status,
      403
    );

    // Employees CSV export for Tenant A Super Admin
    const empExport = await request('/reports/export?reportType=employees', {
      token: tenantA.tokens.admin,
    });
    assert.equal(empExport.status, 200);
    assert.match(empExport.headers.get('content-type'), /text\/csv/);
    assert.match(empExport.body, /'=HYPERLINK/);
    assert.equal(empExport.body.includes(tenantB.tcA.email), false);

    // Branches CSV export
    const branchExport = await request('/reports/export?reportType=branches', {
      token: tenantA.tokens.admin,
    });
    assert.equal(branchExport.status, 200);
    assert.match(branchExport.headers.get('content-type'), /text\/csv/);
    assert.match(branchExport.body, /Main Branch R1/);
    assert.equal(branchExport.body.includes('Main Branch R2'), false);
  });

  it('follow-ups & call outcomes: validates CRUD/escalation/dedup & atomically decrements activeLeadCount on CONVERTED outcome', async () => {
    const tenant = await createTenantFixture('F');

    // Create customer & lead assigned to tcA (increments activeLeadCount -> 1)
    const custFRes = await request('/customers', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: { name: 'Kabir Sen', primaryPhone: '+919866661111' },
    });
    assert.equal(custFRes.status, 201);

    const leadRes = await request('/leads', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: {
        title: 'Conversion FollowUp Lead',
        customerId: custFRes.body.data.customer._id,
        assignedTo: tenant.tcA._id.toString(),
        assignedTeamId: tenant.teamA._id.toString(),
      },
    });
    assert.equal(leadRes.status, 201);
    const lead = leadRes.body.data.lead;

    const initialTcA = await User.findById(tenant.tcA._id);
    assert.equal(initialTcA.activeLeadCount, 1);

    // Unauthenticated rejected (401); Employee gets only own self-scoped list (empty)
    assert.equal((await request('/follow-ups')).status, 401);
    const empFuRes = await request('/follow-ups', { token: tenant.tokens.employee });
    assert.equal(empFuRes.status, 200);
    assert.equal(empFuRes.body.data.followUps.length, 0);

    // Invalid create payload -> 400
    assert.equal(
      (
        await request('/follow-ups', {
          method: 'POST',
          token: tenant.tokens.tcA,
          body: { leadId: 'bad-id' },
        })
      ).status,
      400
    );

    // Create follow-up
    const futureDate = new Date(Date.now() + 3600 * 1000).toISOString();
    const createFu = await request('/follow-ups', {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: {
        leadId: lead._id,
        scheduledAt: futureDate,
        priority: 'HIGH',
        notes: 'Send pricing brochure',
        dedupeKey: 'fu-key-1',
      },
    });
    assert.equal(createFu.status, 201);
    const fuId = createFu.body.data.followUp._id;

    // Telecaller cannot access another telecaller's follow-up or escalate -> 403
    assert.equal(
      (
        await request(`/follow-ups/${fuId}/complete`, {
          method: 'PATCH',
          token: tenant.tokens.tcB,
          body: { completionNotes: 'Unauthorized complete' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await request(`/follow-ups/${fuId}/escalate`, {
          method: 'PATCH',
          token: tenant.tokens.tcA,
          body: { escalatedTo: tenant.teamLeadA._id.toString() },
        })
      ).status,
      403
    );

    // Missing followUpId -> 404
    const fakeId = new mongoose.Types.ObjectId().toString();
    assert.equal(
      (
        await request(`/follow-ups/${fakeId}/complete`, {
          method: 'PATCH',
          token: tenant.tokens.tcA,
          body: {},
        })
      ).status,
      404
    );

    // List, reschedule, escalate (by Team Leader), and complete
    const listFu = await request(`/follow-ups?leadId=${lead._id}`, {
      token: tenant.tokens.tcA,
    });
    assert.equal(listFu.status, 200);
    assert.equal(listFu.body.data.followUps.length, 1);

    const resched = await request(`/follow-ups/${fuId}/reschedule`, {
      method: 'PATCH',
      token: tenant.tokens.tcA,
      body: {
        scheduledAt: new Date(Date.now() + 7200 * 1000).toISOString(),
        notes: 'Customer asked for 2 hours later',
      },
    });
    assert.equal(resched.status, 200);
    assert.equal(resched.body.data.followUp.status, 'RESCHEDULED');

    const escalate = await request(`/follow-ups/${fuId}/escalate`, {
      method: 'PATCH',
      token: tenant.tokens.teamLeadA,
      body: {
        escalatedTo: tenant.manager._id.toString(),
        notes: 'Needs manager approval for discount',
      },
    });
    assert.equal(escalate.status, 200);

    const complete = await request(`/follow-ups/${fuId}/complete`, {
      method: 'PATCH',
      token: tenant.tokens.tcA,
      body: { completionNotes: 'Completed discussion', outcome: 'INTERESTED' },
    });
    assert.equal(complete.status, 200);
    assert.equal(complete.body.data.followUp.status, 'COMPLETED');

    // Re-completing returns 400
    assert.equal(
      (
        await request(`/follow-ups/${fuId}/complete`, {
          method: 'PATCH',
          token: tenant.tokens.tcA,
          body: {},
        })
      ).status,
      400
    );

    // Initiate + complete a mock call, then submit CONVERTED outcome -> activeLeadCount must drop to 0
    const callRes = await request('/calls', {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: { leadId: lead._id },
    });
    assert.equal(callRes.status, 201);
    const callId = callRes.body.data.call._id;

    await request(`/calls/${callId}/simulate-status`, {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: { status: 'COMPLETED', durationSeconds: 60 },
    });

    const outcomeRes = await request(`/calls/${callId}/outcome`, {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: { outcome: 'CONVERTED', notes: 'Signed annual contract' },
    });
    assert.equal(outcomeRes.status, 200);

    const updatedTcA = await User.findById(tenant.tcA._id);
    const updatedLead = await Lead.findById(lead._id);
    const updatedCustomer = await Customer.findById(lead.customerId._id || lead.customerId);
    assert.equal(updatedLead.status, 'CONVERTED');
    assert.equal(updatedCustomer.status, 'CONVERTED');
    assert.equal(updatedTcA.activeLeadCount, 0);
  });

  it('tasks HTTP lifecycle & strict TEAM_LEADER team isolation across employees, customers, leads & calls', async () => {
    const tenant = await createTenantFixture('T');

    // --- Part A: Tasks HTTP ---
    assert.equal((await request('/tasks')).status, 401);

    const badTask = await request('/tasks', {
      method: 'POST',
      token: tenant.tokens.teamLeadA,
      body: { title: 'X', dueDate: 'invalid' },
    });
    assert.equal(badTask.status, 400);

    // Cross-branch assignee rejected -> 400/403 (cross-branch user in branchTwo)
    const crossBranchEmp = await User.create({
      fullName: 'Other Branch Emp',
      email: 'other-br-t@intellicall.ai',
      passwordHash: await User.hashPassword('Password123'),
      role: ROLES.TELECALLER,
      organizationId: tenant.org._id,
      branchId: tenant.branchTwo._id,
    });
    const crossTask = await request('/tasks', {
      method: 'POST',
      token: tenant.tokens.teamLeadA,
      body: {
        assignedTo: crossBranchEmp._id.toString(),
        title: 'Cross branch task',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      },
    });
    assert.ok(crossTask.status === 400 || crossTask.status === 403);

    const createTask = await request('/tasks', {
      method: 'POST',
      token: tenant.tokens.teamLeadA,
      body: {
        assignedTo: tenant.tcA._id.toString(),
        title: 'Verify Enterprise Proposal',
        description: 'Confirm SLA terms',
        priority: 'HIGH',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      },
    });
    assert.equal(createTask.status, 201);
    const taskId = createTask.body.data.task._id;

    // Unassigned other telecaller (tcB) cannot view/update tcA's task -> 403
    assert.equal(
      (await request(`/tasks/${taskId}`, { token: tenant.tokens.tcB })).status,
      403
    );

    // Missing task -> 404
    assert.equal(
      (
        await request(`/tasks/${new mongoose.Types.ObjectId().toString()}`, {
          token: tenant.tokens.tcA,
        })
      ).status,
      404
    );

    // List, Get, Update & Add Comment
    const listTasks = await request('/tasks', { token: tenant.tokens.tcA });
    assert.equal(listTasks.status, 200);
    assert.equal(listTasks.body.data.tasks.length, 1);

    const commentRes = await request(`/tasks/${taskId}/comments`, {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: { content: 'Reviewed SLA clauses' },
    });
    assert.equal(commentRes.status, 201);

    const updateTaskRes = await request(`/tasks/${taskId}`, {
      method: 'PATCH',
      token: tenant.tokens.tcA,
      body: { status: 'COMPLETED' },
    });
    assert.equal(updateTaskRes.status, 200);
    assert.equal(updateTaskRes.body.data.task.status, 'COMPLETED');

    // --- Part B: TEAM_LEADER strict team isolation ---
    // Create Customer + Lead + Call owned by Team A (tcA) and Team B (tcB) in the same branch
    const custAlphaRes = await request('/customers', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: {
        name: 'Cust Alpha',
        primaryPhone: '+919877770001',
        assignedTo: tenant.tcA._id.toString(),
      },
    });
    const custBetaRes = await request('/customers', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: {
        name: 'Cust Beta',
        primaryPhone: '+919877770002',
        assignedTo: tenant.tcB._id.toString(),
      },
    });
    assert.equal(custAlphaRes.status, 201);
    assert.equal(custBetaRes.status, 201);

    const leadARes = await request('/leads', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: {
        title: 'Team A Lead',
        customerId: custAlphaRes.body.data.customer._id,
        assignedTo: tenant.tcA._id.toString(),
        assignedTeamId: tenant.teamA._id.toString(),
      },
    });
    const leadBRes = await request('/leads', {
      method: 'POST',
      token: tenant.tokens.manager,
      body: {
        title: 'Team B Lead',
        customerId: custBetaRes.body.data.customer._id,
        assignedTo: tenant.tcB._id.toString(),
        assignedTeamId: tenant.teamB._id.toString(),
      },
    });
    assert.equal(leadARes.status, 201);
    assert.equal(leadBRes.status, 201);

    const leadA = leadARes.body.data.lead;
    const leadB = leadBRes.body.data.lead;

    const callARes = await request('/calls', {
      method: 'POST',
      token: tenant.tokens.tcA,
      body: { leadId: leadA._id },
    });
    const callBRes = await request('/calls', {
      method: 'POST',
      token: tenant.tokens.tcB,
      body: { leadId: leadB._id },
    });
    assert.equal(callARes.status, 201);
    assert.equal(callBRes.status, 201);

    const callAId = callARes.body.data.call._id;
    const callBId = callBRes.body.data.call._id;

    // Employees: teamLeadA can read tcA, forbidden on tcB; list shows only Team A members
    assert.equal(
      (
        await request(`/employees/${tenant.tcA._id.toString()}`, {
          token: tenant.tokens.teamLeadA,
        })
      ).status,
      200
    );
    assert.equal(
      (
        await request(`/employees/${tenant.tcB._id.toString()}`, {
          token: tenant.tokens.teamLeadA,
        })
      ).status,
      403
    );
    const empList = await request(
      `/employees?teamId=${tenant.teamB._id.toString()}`,
      { token: tenant.tokens.teamLeadA }
    );
    assert.equal(empList.status, 403);

    // Leads: teamLeadA can read leadA, forbidden on leadB; list excludes leadB
    assert.equal(
      (await request(`/leads/${leadA._id}`, { token: tenant.tokens.teamLeadA }))
        .status,
      200
    );
    assert.equal(
      (await request(`/leads/${leadB._id}`, { token: tenant.tokens.teamLeadA }))
        .status,
      403
    );
    const leadList = await request('/leads', { token: tenant.tokens.teamLeadA });
    assert.equal(leadList.status, 200);
    assert.equal(
      leadList.body.data.leads.some((l) => l._id === leadB._id),
      false
    );

    // Customers: teamLeadA can read Cust Alpha, forbidden on Cust Beta; list excludes Cust Beta
    const custAId = leadA.customerId._id || leadA.customerId;
    const custBId = leadB.customerId._id || leadB.customerId;
    assert.equal(
      (
        await request(`/customers/${custAId}`, {
          token: tenant.tokens.teamLeadA,
        })
      ).status,
      200
    );
    assert.equal(
      (
        await request(`/customers/${custBId}`, {
          token: tenant.tokens.teamLeadA,
        })
      ).status,
      403
    );
    const custList = await request('/customers', {
      token: tenant.tokens.teamLeadA,
    });
    assert.equal(custList.status, 200);
    assert.equal(
      custList.body.data.customers.some((c) => c._id === custBId),
      false
    );

    // Calls: teamLeadA can read callA, forbidden on callB; list excludes callB
    assert.equal(
      (await request(`/calls/${callAId}`, { token: tenant.tokens.teamLeadA }))
        .status,
      200
    );
    assert.equal(
      (await request(`/calls/${callBId}`, { token: tenant.tokens.teamLeadA }))
        .status,
      403
    );
    const callList = await request('/calls', { token: tenant.tokens.teamLeadA });
    assert.equal(callList.status, 200);
    assert.equal(
      callList.body.data.calls.some((c) => c._id === callBId),
      false
    );
  });
});
