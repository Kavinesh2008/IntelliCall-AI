import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'unit_test_jwt_secret_minimum_32_characters';
process.env.MONGO_URI =
  process.env.MONGO_URI || 'mongodb://localhost:27017/intelliCallDB_test';

const { aiProvider } = await import('../../src/integrations/ai/AiProvider.js');
const { emailProvider } = await import(
  '../../src/integrations/email/EmailProvider.js'
);
const { computePerformanceRates } = await import(
  '../../src/services/analytics/performanceAnalytics.service.js'
);
const { computeExplainableLeadScore } = await import(
  '../../src/services/analytics/predictiveLead.service.js'
);
const { redactSensitiveMetadata } = await import(
  '../../src/services/auditLog.service.js'
);
const { AuditLog } = await import('../../src/models/AuditLog.model.js');
const { runIdempotentJob } = await import('../../src/jobs/jobRunner.js');
const { LEAD_SOURCE, LEAD_STATUS } = await import('../../src/constants/lead.js');

describe('Unit: Phases 14-21 AI Safety, Analytics, Predictive Intel, Audit & Jobs', () => {
  it('keeps AI and Email providers safely disabled when credentials are unset (no fake results)', async () => {
    const { env } = await import('../../src/config/env.js');
    const prevAiProvider = env.ai.provider;
    const prevAiKey = env.ai.apiKey;
    const prevEmailProvider = env.email.provider;
    try {
      env.ai.provider = '';
      env.ai.apiKey = '';
      env.email.provider = '';

      assert.equal(aiProvider.isConfigured(), false);
      await assert.rejects(
        () => aiProvider.analyzeTranscript({ transcript: 'Hello' }),
        (err) => err.statusCode === 503
      );

      assert.equal(emailProvider.isConfigured(), false);
      const emailRes = await emailProvider.sendEmail({
        to: 'user@intellicall.ai',
        subject: 'Test',
      });
      assert.equal(emailRes.sent, false);
    } finally {
      env.ai.provider = prevAiProvider;
      env.ai.apiKey = prevAiKey;
      env.email.provider = prevEmailProvider;
    }
  });

  it('computes deterministic performance metrics without fabricating rates', () => {
    const metrics = computePerformanceRates({
      totalAssignedLeads: 20,
      leadsContacted: 15,
      interestedLeads: 6,
      convertedLeads: 4,
      lostLeads: 2,
      totalCalls: 18,
      answeredCalls: 12,
      completedCalls: 10,
      failedCalls: 2,
      totalDurationSeconds: 1250,
      totalFollowUps: 8,
      completedFollowUps: 6,
      overdueFollowUps: 1,
    });

    assert.equal(metrics.conversionRatePercent, 20);
    assert.equal(metrics.followUpCompletionRatePercent, 75);
    assert.equal(metrics.avgCallDurationSeconds, 125);

    const zeroMetrics = computePerformanceRates({});
    assert.equal(zeroMetrics.conversionRatePercent, 0);
    assert.equal(zeroMetrics.avgCallDurationSeconds, 0);
  });

  it('computes explainable rule-based lead priority explicitly labeled non-ML', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    const hotLead = {
      status: LEAD_STATUS.INTERESTED,
      source: LEAD_SOURCE.REFERRAL,
      lastContactedAt: new Date('2026-12-09T10:00:00Z'),
      createdAt: new Date('2026-12-08T10:00:00Z'),
    };
    const hot = computeExplainableLeadScore({
      lead: hotLead,
      totalCalls: 3,
      positiveOutcomeCalls: 2,
      overdueFollowUps: 0,
      now,
    });

    assert.equal(hot.modelType, 'RULE_BASED_HEURISTIC');
    assert.equal(hot.isMachineLearning, false);
    assert.equal(hot.priorityCategory, 'CRITICAL');
    assert.equal(hot.isStale, false);

    const staleLead = {
      status: LEAD_STATUS.ASSIGNED,
      source: LEAD_SOURCE.COLD_CALL,
      lastContactedAt: null,
      createdAt: new Date('2026-11-20T10:00:00Z'),
    };
    const stale = computeExplainableLeadScore({
      lead: staleLead,
      totalCalls: 0,
      positiveOutcomeCalls: 0,
      overdueFollowUps: 1,
      now,
    });
    assert.equal(stale.isStale, true);
    assert.ok(stale.priorityScore < hot.priorityScore);
  });

  it('redacts sensitive metadata fields and enforces AuditLog immutability hooks', async () => {
    const cleaned = redactSensitiveMetadata({
      userEmail: 'admin@intellicall.ai',
      password: 'PlaintextPassword',
      nested: {
        accessToken: 'jwt-secret',
        recordingUrl: 'https://private/rec.mp3',
        safeCount: 5,
      },
    });

    assert.equal(cleaned.userEmail, 'admin@intellicall.ai');
    assert.equal(cleaned.password, '[REDACTED]');
    assert.equal(cleaned.nested.accessToken, '[REDACTED]');
    assert.equal(cleaned.nested.recordingUrl, '[REDACTED]');
    assert.equal(cleaned.nested.safeCount, 5);

    await assert.rejects(
      () =>
        AuditLog.updateOne(
          { _id: new mongoose.Types.ObjectId() },
          { $set: { action: 'TAMPERED' } }
        ),
      /immutable/i
    );
  });

  it('skips background jobs safely when database is disconnected', async () => {
    const result = await runIdempotentJob('testJob', async () => ({ ok: true }));
    assert.equal(result.skipped, true);
    assert.equal(result.reason, 'Database not connected');
  });
});
