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
const { CallAnalysis } = await import(
  '../../src/models/CallAnalysis.model.js'
);
const { CustomerMemory } = await import(
  '../../src/models/CustomerMemory.model.js'
);
const { Notification } = await import(
  '../../src/models/Notification.model.js'
);
const { AuditLog } = await import('../../src/models/AuditLog.model.js');
const { ROLES } = await import('../../src/constants/roles.js');
const { ANALYSIS_STATUS, SENTIMENT_VALUES } = await import(
  '../../src/constants/conversation.js'
);
const authService = await import('../../src/services/auth.service.js');
const conversationService = await import(
  '../../src/services/conversation/conversationIntelligence.service.js'
);
const jobRunner = await import('../../src/jobs/jobRunner.js');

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
    CallAnalysis.deleteMany({}),
    CustomerMemory.deleteMany({}),
    Notification.deleteMany({}),
    mongoose.connection.db.collection('auditlogs').deleteMany({}),
  ]);
};

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const ct = response.headers.get('content-type') || '';
  return {
    status: response.status,
    body: ct.includes('application/json')
      ? await response.json()
      : await response.text(),
  };
};

describe('Integration: Phases 8-22 End-to-End Platform Flows', () => {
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

  it('executes full lead -> distribution -> mock call -> outcome/follow-up -> AI job -> customer memory -> analytics -> reports -> audit flow', async () => {
    const hash = await User.hashPassword('Password123');
    const admin = await User.create({
      fullName: 'Root Admin',
      email: 'e2e-admin@intellicall.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const org = await Organization.create({
      name: 'E2E Org',
      code: 'E2E',
      contactEmail: 'ops@e2e.ai',
      contactPhone: '+919800000000',
      settings: { callRecordingEnabled: true },
      createdBy: admin._id,
    });
    admin.organizationId = org._id;
    await admin.save();

    const branch = await Branch.create({
      organizationId: org._id,
      name: 'Main Branch',
      code: 'MAIN',
      phone: '+918011110000',
      settings: { callRecordingEnabled: true },
      createdBy: admin._id,
    });

    const tcBusy = await User.create({
      fullName: 'Busy Caller',
      email: 'busy@e2e.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: branch._id,
      activeLeadCount: 25,
      maxLeadCapacity: 50,
    });
    const tcLight = await User.create({
      fullName: 'Light Caller',
      email: 'light@e2e.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: org._id,
      branchId: branch._id,
      activeLeadCount: 1,
      maxLeadCapacity: 50,
    });

    const adminToken = authService.signAccessToken(admin);
    const tcLightToken = authService.signAccessToken(tcLight);

    // 1. Create Customer & Lead
    const custRes = await request('/customers', {
      method: 'POST',
      token: adminToken,
      body: {
        branchId: branch._id.toString(),
        assignedTo: tcLight._id.toString(),
        name: 'Asha Menon',
        primaryPhone: '+919876500001',
        email: 'asha@client.com',
      },
    });
    assert.equal(custRes.status, 201);
    const customerId = custRes.body.data.customer._id;

    const leadRes = await request('/leads', {
      method: 'POST',
      token: adminToken,
      body: {
        branchId: branch._id.toString(),
        customerId,
        title: 'Enterprise Telephony Rollout',
        priority: 'HIGH',
      },
    });
    assert.equal(leadRes.status, 201);
    const leadId = leadRes.body.data.lead._id;

    // 2. Intelligent auto-assignment picks tcLight over tcBusy
    const assignRes = await request('/lead-assignments/auto', {
      method: 'POST',
      token: adminToken,
      body: { leadId, strategy: 'LEAST_ACTIVE' },
    });
    assert.equal(assignRes.status, 200);
    assert.equal(
      assignRes.body.data.assignment.assignedTo,
      tcLight._id.toString()
    );

    // 3. Initiate simulated mock call
    const callRes = await request('/calls', {
      method: 'POST',
      token: tcLightToken,
      body: {
        leadId,
        callerNumber: '+918011110000',
        recordingConsent: true,
      },
    });
    assert.equal(callRes.status, 201);
    assert.equal(callRes.body.data.call.isSimulated, true);
    const callId = callRes.body.data.call._id;

    // 4. Simulate call completion + recording
    const simRes = await request(`/calls/${callId}/simulate-status`, {
      method: 'POST',
      token: tcLightToken,
      body: {
        status: 'COMPLETED',
        durationSeconds: 120,
        simulateRecording: true,
      },
    });
    assert.equal(simRes.status, 200);

    // Recording access restricted from agents by default org policy -> 403; SUPER_ADMIN succeeds -> 200
    const agentRecRes = await request(`/calls/${callId}/recording`, {
      token: tcLightToken,
    });
    assert.equal(agentRecRes.status, 403);

    const recRes = await request(`/calls/${callId}/recording`, {
      token: adminToken,
    });
    assert.equal(recRes.status, 200);
    assert.ok(recRes.body.data.accessToken);

    // 5. Submit call outcome twice with same dedupeKey -> single follow-up created
    const outcomeBody = {
      outcome: 'CALLBACK_REQUESTED',
      notes: 'Needs 100-seat quote',
      nextFollowUpAt: new Date(Date.now() + 3600_000).toISOString(),
      dedupeKey: `outcome:${callId}`,
    };
    const o1 = await request(`/calls/${callId}/outcome`, {
      method: 'POST',
      token: tcLightToken,
      body: outcomeBody,
    });
    assert.equal(o1.status, 200);
    assert.ok(o1.body.data.followUp);

    const o2 = await request(`/calls/${callId}/outcome`, {
      method: 'POST',
      token: tcLightToken,
      body: outcomeBody,
    });
    assert.equal(o2.status, 200);
    assert.equal(o2.body.data.duplicateFollowUpSkipped, true);

    // 6. Process AI analysis with mocked AI adapter & inspect Customer Memory
    const fakeAiAdapter = {
      name: 'TEST_MOCK_AI',
      isConfigured: () => true,
      transcribeAudio: async () => ({ transcript: 'Customer asked for 100 seats.' }),
      analyzeTranscript: async () => ({
        summary: 'Customer wants 100-seat quote',
        sentiment: SENTIMENT_VALUES.POSITIVE,
        intent: 'PURCHASE',
        requirements: ['100 seats'],
        objections: ['Needs Q1 discount'],
        promisedActions: ['Send formal proposal'],
        recommendedNextAction: 'Send quote',
        qualityScore: 88,
      }),
    };

    const { analysis } = await conversationService.queueCallAnalysis({
      actor: tcLight,
      callId,
      transcriptOverride: 'Customer asked for 100 seats.',
      aiAdapter: fakeAiAdapter,
    });
    const completed = await conversationService.processCallAnalysisJob({
      analysisId: analysis._id,
      transcriptOverride: 'Customer asked for 100 seats.',
      aiAdapter: fakeAiAdapter,
    });
    assert.equal(completed.status, ANALYSIS_STATUS.COMPLETED);

    const brief = await request(
      `/customer-memory/${customerId}/pre-call-brief`,
      { token: tcLightToken }
    );
    assert.equal(brief.status, 200);
    assert.equal(brief.body.data.memory.requirements[0].text, '100 seats');

    // 7. Analytics & Predictive Lead Intelligence
    const myAnalytics = await request('/analytics/me?includeSimulated=true', {
      token: tcLightToken,
    });
    assert.equal(myAnalytics.status, 200);
    assert.equal(myAnalytics.body.data.metrics.completedCalls, 1);

    const leadIntel = await request(`/analytics/leads/${leadId}`, {
      token: tcLightToken,
    });
    assert.equal(leadIntel.status, 200);
    assert.equal(leadIntel.body.data.intelligence.isMachineLearning, false);

    // 8. Background job detects overdue task & creates deduped notification
    await Task.create({
      organizationId: org._id,
      branchId: branch._id,
      assignedTo: tcLight._id,
      createdBy: admin._id,
      title: 'Overdue Proposal',
      dueDate: new Date(Date.now() - 3600_000),
    });
    await jobRunner.runIdempotentJob(
      'markOverdueTasks',
      jobRunner.markOverdueTasksJob
    );

    const notifRes = await request('/notifications', { token: tcLightToken });
    assert.equal(notifRes.status, 200);
    assert.equal(notifRes.body.data.unreadCount, 2);

    // 9. BI Reports & Audit Logs
    const overview = await request('/reports/overview?includeSimulated=true', {
      token: adminToken,
    });
    assert.equal(overview.status, 200);

    const auditRes = await request('/audit-logs', { token: adminToken });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.data.logs.length >= 1);
  });

  it('enforces strict multi-tenant isolation across customers, leads, calls, recordings, teams, branches, tasks, AI, and analytics', async () => {
    const hash = await User.hashPassword('Password123');
    const adminA = await User.create({
      fullName: 'Admin A',
      email: 'tiso-a@intellicall.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });
    const adminB = await User.create({
      fullName: 'Admin B',
      email: 'tiso-b@intellicall.ai',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
    });

    const orgA = await Organization.create({
      name: 'Org A',
      code: 'TISO_A',
      contactEmail: 'a@tiso.ai',
      contactPhone: '+919800000011',
      createdBy: adminA._id,
    });
    const orgB = await Organization.create({
      name: 'Org B',
      code: 'TISO_B',
      contactEmail: 'b@tiso.ai',
      contactPhone: '+919800000022',
      createdBy: adminB._id,
    });

    adminA.organizationId = orgA._id;
    adminB.organizationId = orgB._id;
    await Promise.all([adminA.save(), adminB.save()]);

    const branchA = await Branch.create({
      organizationId: orgA._id,
      name: 'Branch A1',
      code: 'BA1',
      phone: '+918011110011',
      createdBy: adminA._id,
    });
    const branchB = await Branch.create({
      organizationId: orgB._id,
      name: 'Branch B1',
      code: 'BB1',
      phone: '+918011110022',
      createdBy: adminB._id,
    });

    const teamA1 = await Team.create({
      organizationId: orgA._id,
      branchId: branchA._id,
      name: 'Team A1',
      code: 'TA1',
      createdBy: adminA._id,
    });
    const teamA2 = await Team.create({
      organizationId: orgA._id,
      branchId: branchA._id,
      name: 'Team A2',
      code: 'TA2',
      createdBy: adminA._id,
    });

    const tlA1 = await User.create({
      fullName: 'TL A1',
      email: 'tla1@tiso.ai',
      passwordHash: hash,
      role: ROLES.TEAM_LEADER,
      organizationId: orgA._id,
      branchId: branchA._id,
      teamId: teamA1._id,
    });
    const tcB = await User.create({
      fullName: 'TC B',
      email: 'tcb@tiso.ai',
      passwordHash: hash,
      role: ROLES.TELECALLER,
      organizationId: orgB._id,
      branchId: branchB._id,
    });

    const custB = await Customer.create({
      customerCode: 'CUS-B001',
      organizationId: orgB._id,
      branchId: branchB._id,
      assignedTo: tcB._id,
      name: 'Org B Customer',
      primaryPhone: '+919900000099',
      normalizedPhone: '+919900000099',
      createdBy: adminB._id,
    });
    const leadB = await Lead.create({
      leadCode: 'LD-B001',
      organizationId: orgB._id,
      branchId: branchB._id,
      customerId: custB._id,
      assignedTo: tcB._id,
      title: 'Org B Deal',
      createdBy: adminB._id,
    });
    const callB = await Call.create({
      callCode: 'CALL-B001',
      organizationId: orgB._id,
      branchId: branchB._id,
      leadId: leadB._id,
      customerId: custB._id,
      callerId: tcB._id,
      provider: 'MOCK',
      isSimulated: true,
      providerCallSid: 'MOCK_B_001',
      callerNumber: '+918011110022',
      customerNumber: '+919900000099',
      status: 'COMPLETED',
      durationSeconds: 60,
      createdBy: tcB._id,
    });
    await CallRecording.create({
      organizationId: orgB._id,
      branchId: branchB._id,
      callId: callB._id,
      provider: 'MOCK',
      isSimulated: true,
      storageRef: 'ref://local-ref/b-secret',
      status: 'AVAILABLE',
    });

    const tokenA = authService.signAccessToken(adminA);
    const tlToken = authService.signAccessToken(tlA1);

    // 1. Org A cannot read Org B's customers
    assert.equal(
      (await request(`/customers/${custB._id}`, { token: tokenA })).status,
      403
    );
    // 2. Org A cannot update Org B's leads
    assert.equal(
      (
        await request(`/leads/${leadB._id}`, {
          method: 'PATCH',
          token: tokenA,
          body: { title: 'Tampered' },
        })
      ).status,
      403
    );
    // 3. Org A cannot access Org B's calls
    assert.equal(
      (await request(`/calls/${callB._id}`, { token: tokenA })).status,
      403
    );
    // 4. Team leader cannot access unrelated team
    assert.equal(
      (await request(`/teams/${teamA2._id}`, { token: tlToken })).status,
      403
    );
    // 5. Org A cannot access Org B's branch
    assert.equal(
      (await request(`/branches/${branchB._id}`, { token: tokenA })).status,
      403
    );
    // 6. Recording access is tenant-restricted
    assert.equal(
      (await request(`/calls/${callB._id}/recording`, { token: tokenA }))
        .status,
      403
    );
    // 7. Task cannot link a lead from another organization
    assert.equal(
      (
        await request('/tasks', {
          method: 'POST',
          token: tokenA,
          body: {
            title: 'Cross-Org Link Attempt',
            relatedLeadId: leadB._id.toString(),
            dueDate: new Date(Date.now() + 86400_000).toISOString(),
          },
        })
      ).status,
      403
    );
    // 8. Org A analytics never aggregates Org B's call
    const orgAAnalytics = await request(
      '/analytics/overview?includeSimulated=true',
      { token: tokenA }
    );
    assert.equal(orgAAnalytics.status, 200);
    assert.equal(orgAAnalytics.body.data.metrics.totalCalls, 0);
  });
});
